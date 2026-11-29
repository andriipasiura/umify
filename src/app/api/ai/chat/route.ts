import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  safeValidateUIMessages,
  streamText,
  toUIMessageStream,
} from 'ai';

import { auth } from '@/auth';
import {
  CHAT_BODY_MAX_BYTES,
  CHAT_TEXT_MAX,
  chatRequestSchema,
} from '@/features/diagram/ai/chat-api.schema';
import { chatTools, type DiagramChatMessage } from '@/features/diagram/ai/chat-tools';
import { diagramModel } from '@/features/diagram/ai/diagram-model';
import { buildDiagramContext, CHAT_SYSTEM_PROMPT } from '@/features/diagram/ai/system-prompt';
import { consumeRateLimit, type RateLimitResult } from '@/lib/rate-limit';

export const maxDuration = 60;

const HOUR_MS = 60 * 60 * 1000;
const TURN_LIMIT = { limit: 30, windowMs: HOUR_MS };
const STEP_LIMIT = { limit: 120, windowMs: HOUR_MS };
const MAX_STEPS = 3;
const TEMPERATURE = 0.2;
const MAX_OUTPUT_TOKENS = 2000;

const errorResponse = (
  status: number,
  error: string,
  message: string,
  extra: Record<string, unknown> = {},
  headers?: HeadersInit,
) => Response.json({ error, message, ...extra }, { status, headers });

const rateLimitedResponse = (limit: Extract<RateLimitResult, { ok: false }>) =>
  errorResponse(
    429,
    'rate_limited',
    `AI chat limit reached. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} min.`,
    { retryAfterSeconds: limit.retryAfterSeconds },
    { 'Retry-After': String(limit.retryAfterSeconds) },
  );

const textLength = (message: DiagramChatMessage) =>
  message.parts.reduce((sum, part) => sum + (part.type === 'text' ? part.text.length : 0), 0);

const handleChat = async (req: Request): Promise<Response> => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return errorResponse(401, 'unauthorized', 'Sign in to use AI chat.');

  const raw = await req.text();
  if (raw.length > CHAT_BODY_MAX_BYTES) {
    return errorResponse(413, 'too_large', 'This chat is too long. Start a new chat.');
  }

  const parsed = chatRequestSchema.safeParse(
    (() => {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    })(),
  );
  if (!parsed.success) return errorResponse(400, 'invalid_input', 'Invalid chat request.');

  const validated = await safeValidateUIMessages<DiagramChatMessage>({
    messages: parsed.data.messages,
    tools: chatTools,
  });
  if (!validated.success) return errorResponse(400, 'invalid_input', 'Invalid chat messages.');

  const messages = validated.data;
  const last = messages[messages.length - 1];
  if (messages.some((m) => m.role === 'system')) {
    return errorResponse(400, 'invalid_input', 'Invalid chat messages.');
  }
  if (messages.some((m) => m.role === 'user' && textLength(m) > CHAT_TEXT_MAX)) {
    return errorResponse(
      400,
      'invalid_input',
      `Messages must be at most ${CHAT_TEXT_MAX} characters.`,
    );
  }

  if (last.role === 'user') {
    const turn = await consumeRateLimit({ key: `ai-chat:${userId}`, ...TURN_LIMIT });
    if (!turn.ok) return rateLimitedResponse(turn);
  }
  const step = await consumeRateLimit({ key: `ai-chat-step:${userId}`, ...STEP_LIMIT });
  if (!step.ok) return rateLimitedResponse(step);

  const result = streamText({
    model: diagramModel,
    instructions: [
      { role: 'system', content: CHAT_SYSTEM_PROMPT },
      { role: 'system', content: buildDiagramContext(parsed.data.diagram) },
    ],
    messages: await convertToModelMessages(messages, { tools: chatTools }),
    tools: chatTools,
    stopWhen: isStepCount(MAX_STEPS),
    temperature: TEMPERATURE,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    maxRetries: 1,
    abortSignal: req.signal,
    providerOptions: { deepseek: { thinking: { type: 'disabled' } } },
    onError: ({ error }) => console.error('[ai/chat] stream error', error),
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream<typeof chatTools, DiagramChatMessage>({
      stream: result.stream,
      tools: chatTools,
      originalMessages: messages,
      onError: () => 'The AI service is unavailable right now. Try again later.',
    }),
  });
};

export async function POST(req: Request) {
  try {
    return await handleChat(req);
  } catch (error) {
    console.error('[ai/chat] unexpected error', error);
    return errorResponse(500, 'internal_error', 'Something went wrong. Try again.');
  }
}
