import { act, renderHook } from '@testing-library/react';
import { APICallError } from 'ai';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const addToolOutput = vi.fn();
const regenerate = vi.fn();
let chatMessages: unknown[] = [];
let chatOptions: { onToolCall: (arg: { toolCall: unknown }) => void } | undefined;

vi.mock('@ai-sdk/react', () => ({
  useChat: (options: typeof chatOptions) => {
    chatOptions = options;
    return {
      messages: chatMessages,
      status: 'ready',
      error: undefined,
      addToolOutput,
      sendMessage: vi.fn(),
      stop: vi.fn(),
      regenerate,
      setMessages: vi.fn(),
      clearError: vi.fn(),
    };
  },
}));

import { useDiagramStore } from '../store/diagram-store';
import { type UmlNode } from '../types';
import { toChatError, useDiagramChat } from './use-diagram-chat';

const apiError = (statusCode: number, body: unknown) =>
  new APICallError({
    message: 'failed',
    url: '/api/ai/chat',
    requestBodyValues: undefined,
    statusCode,
    responseBody: JSON.stringify(body),
  });

const customer = {
  id: 'c',
  type: 'actor',
  position: { x: 0, y: 0 },
  data: { kind: 'actor', label: 'Customer' },
} as UmlNode;

const callTool = (input: unknown) =>
  act(() =>
    chatOptions!.onToolCall({
      toolCall: { toolCallId: 't1', toolName: 'editDiagram', dynamic: false, input },
    }),
  );

beforeEach(() => {
  addToolOutput.mockClear();
  regenerate.mockClear();
  chatMessages = [];
  useDiagramStore.getState().load({ nodes: [customer], edges: [] });
});

describe('toChatError', () => {
  test('maps 401 to unauthorized', () => {
    expect(toChatError(apiError(401, { error: 'unauthorized', message: 'x' })).kind).toBe(
      'unauthorized',
    );
  });

  test('maps 429 to rate_limited with an absolute retry time', () => {
    expect(
      toChatError(
        apiError(429, { error: 'rate_limited', message: 'Wait.', retryAfterSeconds: 60 }),
        1000,
      ),
    ).toEqual({ kind: 'rate_limited', message: 'Wait.', retryAt: 61_000 });
  });

  test('uses the server message for other failures', () => {
    expect(toChatError(apiError(500, { error: 'internal_error', message: 'Boom.' }))).toEqual({
      kind: 'other',
      message: 'Boom.',
      retryAt: null,
    });
  });

  test('reports network failures', () => {
    expect(toChatError(new TypeError('Failed to fetch')).message).toContain('connection');
  });
});

describe('useDiagramChat tool calls', () => {
  test('applies a valid edit to the store as one undo step and reports the summary', () => {
    const { result } = renderHook(() => useDiagramChat('d1'));
    callTool({
      ops: [
        { op: 'addUseCase', ref: 'u', label: 'Place Order' },
        { op: 'addRelation', type: 'association', from: 'c', to: 'u' },
      ],
    });

    const state = useDiagramStore.getState();
    expect(state.nodes.map((n) => n.data.label)).toContain('Place Order');
    expect(state.dirty).toBe(true);
    expect(addToolOutput).toHaveBeenCalledWith({
      tool: 'editDiagram',
      toolCallId: 't1',
      output: { ok: true, summary: 'Added 1 use case, 1 relation.' },
    });
    expect(result.current.appliedEdits.t1.historyEntry).toBe(state.past.at(-1));

    act(() => useDiagramStore.getState().undo());
    expect(useDiagramStore.getState().nodes.map((n) => n.id)).toEqual(['c']);
  });

  test('returns errors and leaves the store untouched for an invalid edit', () => {
    renderHook(() => useDiagramChat('d1'));
    callTool({ ops: [{ op: 'remove', id: 'missing' }] });

    expect(useDiagramStore.getState().past).toHaveLength(0);
    expect(addToolOutput).toHaveBeenCalledWith(
      expect.objectContaining({
        output: { ok: false, errors: [expect.stringContaining('missing')] },
      }),
    );
  });
});

describe('useDiagramChat retry', () => {
  test('undoes the edit applied by the last reply before regenerating it', () => {
    const { result, rerender } = renderHook(() => useDiagramChat('d1'));
    callTool({ ops: [{ op: 'addActor', ref: 'a', label: 'Admin' }] });
    chatMessages = [
      { id: 'm1', role: 'user', parts: [{ type: 'text', text: 'Add Admin' }] },
      {
        id: 'm2',
        role: 'assistant',
        parts: [{ type: 'tool-editDiagram', toolCallId: 't1', state: 'output-available' }],
      },
    ];
    rerender();

    act(() => result.current.retry());
    expect(useDiagramStore.getState().nodes.map((n) => n.id)).toEqual(['c']);
    expect(regenerate).toHaveBeenCalled();
  });
});
