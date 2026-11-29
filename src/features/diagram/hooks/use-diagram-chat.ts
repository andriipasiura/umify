'use client';

import { useChat } from '@ai-sdk/react';
import {
  APICallError,
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithToolCalls,
} from 'ai';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { applyDiagramOps } from '@/features/diagram/ai/apply-diagram-ops';
import { type DiagramChatMessage, EDIT_DIAGRAM_TOOL } from '@/features/diagram/ai/chat-tools';
import {
  editDiagramInputSchema,
  type EditDiagramOutput,
} from '@/features/diagram/ai/diagram-ops.schema';
import { generateErrorSchema } from '@/features/diagram/ai/generate-api.schema';
import { toDiagramContent } from '@/features/diagram/lib/serialize-content';
import { useDiagramStore } from '@/features/diagram/store/diagram-store';
import { type UmlEdge, type UmlNode } from '@/features/diagram/types';

export const CHAT_ENDPOINT = '/api/ai/chat';

export type ChatErrorKind = 'unauthorized' | 'rate_limited' | 'too_long' | 'other';

export type ChatError = {
  kind: ChatErrorKind;
  message: string;
  retryAt: number | null;
};

export type AppliedEdit = { historyEntry: object | undefined };

const FALLBACK_MESSAGE = 'Something went wrong. Try again.';
const UNAUTHORIZED_MESSAGE = 'Sign in again to use AI chat.';
const NETWORK_MESSAGE = 'Could not reach the server. Check your connection and try again.';

const parseBody = (text: string | undefined) => {
  try {
    const parsed = generateErrorSchema.safeParse(JSON.parse(text ?? ''));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
};

export const toChatError = (error: Error, now = Date.now()): ChatError => {
  if (APICallError.isInstance(error)) {
    const body = parseBody(error.responseBody);
    switch (error.statusCode) {
      case 401:
        return { kind: 'unauthorized', message: UNAUTHORIZED_MESSAGE, retryAt: null };
      case 429:
        return {
          kind: 'rate_limited',
          message: body?.message ?? FALLBACK_MESSAGE,
          retryAt:
            body?.retryAfterSeconds !== undefined ? now + body.retryAfterSeconds * 1000 : null,
        };
      case 413:
        return { kind: 'too_long', message: body?.message ?? FALLBACK_MESSAGE, retryAt: null };
      default:
        return { kind: 'other', message: body?.message ?? FALLBACK_MESSAGE, retryAt: null };
    }
  }
  if (error instanceof TypeError) return { kind: 'other', message: NETWORK_MESSAGE, retryAt: null };
  return { kind: 'other', message: error.message || FALLBACK_MESSAGE, retryAt: null };
};

const runEdit = (input: unknown): { output: EditDiagramOutput; applied?: AppliedEdit } => {
  const parsed = editDiagramInputSchema.safeParse(input);
  if (!parsed.success) {
    return { output: { ok: false, errors: parsed.error.issues.map((i) => i.message) } };
  }
  const { nodes, edges, applyContent } = useDiagramStore.getState();
  const result = applyDiagramOps(toDiagramContent(nodes, edges), parsed.data);
  if (!result.ok) return { output: { ok: false, errors: result.errors } };

  applyContent({
    nodes: result.content.nodes as UmlNode[],
    edges: result.content.edges as UmlEdge[],
  });
  return {
    output: { ok: true, summary: result.summary },
    applied: { historyEntry: useDiagramStore.getState().past.at(-1) },
  };
};

export const useDiagramChat = (diagramId: string) => {
  const [appliedEdits, setAppliedEdits] = useState<Record<string, AppliedEdit>>({});

  const transport = useMemo(
    () =>
      new DefaultChatTransport<DiagramChatMessage>({
        api: CHAT_ENDPOINT,
        prepareSendMessagesRequest: ({ messages, body }) => {
          const { nodes, edges } = useDiagramStore.getState();
          return { body: { ...body, messages, diagram: toDiagramContent(nodes, edges) } };
        },
      }),
    [],
  );

  const chat = useChat<DiagramChatMessage>({
    id: `diagram-chat:${diagramId}`,
    transport,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    onToolCall: ({ toolCall }) => {
      if (toolCall.dynamic || toolCall.toolName !== EDIT_DIAGRAM_TOOL) return;
      const { output, applied } = runEdit(toolCall.input);
      if (applied) setAppliedEdits((prev) => ({ ...prev, [toolCall.toolCallId]: applied }));
      void chat.addToolOutput({
        tool: EDIT_DIAGRAM_TOOL,
        toolCallId: toolCall.toolCallId,
        output,
      });
    },
  });

  const error = useMemo(() => (chat.error ? toChatError(chat.error) : null), [chat.error]);
  const { clearError } = chat;

  useEffect(() => {
    if (!error?.retryAt) return;
    const timer = setTimeout(clearError, Math.max(0, error.retryAt - Date.now()));
    return () => clearTimeout(timer);
  }, [error, clearError]);

  const send = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      void chat.sendMessage({ text: trimmed });
    },
    [chat],
  );

  const retry = useCallback(() => {
    const last = chat.messages.at(-1);
    if (last?.role === 'assistant') {
      const edits = last.parts
        .map((p) => (p.type === 'tool-editDiagram' ? appliedEdits[p.toolCallId] : undefined))
        .filter((edit): edit is AppliedEdit => Boolean(edit))
        .reverse();
      for (const edit of edits) {
        const store = useDiagramStore.getState();
        if (store.past.at(-1) === edit.historyEntry) store.undo();
      }
    }
    void chat.regenerate();
  }, [chat, appliedEdits]);

  const reset = useCallback(() => {
    void chat.stop();
    chat.setMessages([]);
    chat.clearError();
    setAppliedEdits({});
  }, [chat]);

  return {
    messages: chat.messages,
    status: chat.status,
    busy: chat.status === 'submitted' || chat.status === 'streaming',
    error,
    appliedEdits,
    send,
    stop: chat.stop,
    retry,
    reset,
  };
};

export type UseDiagramChatResult = ReturnType<typeof useDiagramChat>;
