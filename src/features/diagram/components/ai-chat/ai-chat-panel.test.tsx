import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';

import { type DiagramChatMessage } from '@/features/diagram/ai/chat-tools';
import { type UseDiagramChatResult } from '@/features/diagram/hooks/use-diagram-chat';
import { render, screen } from '@/test/render';

import { AiChatFab } from './ai-chat-fab';
import { AiChatPanel } from './ai-chat-panel';

const makeChat = (overrides: Partial<UseDiagramChatResult> = {}): UseDiagramChatResult => ({
  messages: [],
  status: 'ready',
  busy: false,
  error: null,
  appliedEdits: {},
  send: vi.fn(),
  stop: vi.fn(),
  retry: vi.fn(),
  reset: vi.fn(),
  ...overrides,
});

const viewProps = {
  view: 'sidebar' as const,
  onViewChange: vi.fn(),
  onCopyLink: vi.fn().mockResolvedValue(undefined),
};

const conversation: DiagramChatMessage[] = [
  { id: 'm1', role: 'user', parts: [{ type: 'text', text: 'Add an Admin' }] },
  {
    id: 'm2',
    role: 'assistant',
    parts: [
      {
        type: 'tool-editDiagram',
        toolCallId: 't1',
        state: 'output-available',
        input: { ops: [{ op: 'addActor', ref: 'a', label: 'Admin' }] },
        output: { ok: true, summary: 'Added 1 actor.' },
      },
      { type: 'text', text: 'Added the Admin actor.' },
    ],
  },
];

describe('AiChatPanel', () => {
  test('sends on Enter and keeps Shift+Enter for new lines', async () => {
    const chat = makeChat();
    render(<AiChatPanel {...viewProps} chat={chat} onClose={vi.fn()} />);

    const input = screen.getByRole('textbox', { name: 'Message UmiFy AI' });
    await userEvent.type(input, 'How many actors?{Shift>}{Enter}{/Shift}');
    expect(chat.send).not.toHaveBeenCalled();
    await userEvent.type(input, '{Enter}');
    expect(chat.send).toHaveBeenCalledWith('How many actors?\n');
    expect(input).toHaveValue('');
  });

  test('sends an example request from the empty state', async () => {
    const chat = makeChat();
    render(<AiChatPanel {...viewProps} chat={chat} onClose={vi.fn()} />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Add an Admin actor who manages users' }),
    );
    expect(chat.send).toHaveBeenCalledWith('Add an Admin actor who manages users');
  });

  test('shows the conversation with the edit summary', async () => {
    render(
      <AiChatPanel {...viewProps} chat={makeChat({ messages: conversation })} onClose={vi.fn()} />,
    );
    expect(screen.getByText('Add an Admin')).toBeInTheDocument();
    expect(screen.getByText('Added the Admin actor.')).toBeInTheDocument();
    expect(screen.getByText('Edited diagram')).toBeInTheDocument();
    expect(screen.getByText('Added 1 actor.')).toBeInTheDocument();
  });

  test('shows Stop while busy', async () => {
    const chat = makeChat({ busy: true, status: 'streaming' });
    render(<AiChatPanel {...viewProps} chat={chat} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Stop generating' }));
    expect(chat.stop).toHaveBeenCalled();
  });

  test('blocks sending while rate limited and offers retry for other errors', async () => {
    const { rerender } = render(
      <AiChatPanel
        {...viewProps}
        chat={makeChat({
          error: { kind: 'rate_limited', message: 'Limit reached.', retryAt: null },
        })}
        onClose={vi.fn()}
      />,
    );
    await userEvent.type(screen.getByRole('textbox'), 'hi');
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();

    const chat = makeChat({ error: { kind: 'other', message: 'Boom.', retryAt: null } });
    rerender(<AiChatPanel {...viewProps} chat={chat} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(chat.retry).toHaveBeenCalled();
  });

  test('closes on Escape and starts a new chat', async () => {
    const onClose = vi.fn();
    const chat = makeChat({ messages: conversation });
    render(<AiChatPanel {...viewProps} chat={chat} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'New chat' }));
    expect(chat.reset).toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});

describe('AiChatPanel message actions', () => {
  test('copy shows a check instead of a toast', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    render(
      <AiChatPanel {...viewProps} chat={makeChat({ messages: conversation })} onClose={vi.fn()} />,
    );

    await user.click(screen.getByRole('button', { name: 'Copy' }));
    expect(writeText).toHaveBeenCalledWith('Added the Admin actor.');
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });

  test('retry is offered on the last reply only when idle', async () => {
    const chat = makeChat({ messages: conversation });
    const { rerender } = render(<AiChatPanel {...viewProps} chat={chat} onClose={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(chat.retry).toHaveBeenCalled();

    rerender(
      <AiChatPanel
        {...viewProps}
        chat={makeChat({ messages: conversation, busy: true })}
        onClose={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  });

  test('does not auto-scroll when the user scrolled up', () => {
    const { rerender } = render(
      <AiChatPanel {...viewProps} chat={makeChat({ messages: conversation })} onClose={vi.fn()} />,
    );
    const log = screen.getByRole('log');
    Object.defineProperty(log, 'scrollHeight', { configurable: true, value: 1000 });
    Object.defineProperty(log, 'clientHeight', { configurable: true, value: 300 });
    log.scrollTop = 100;
    log.dispatchEvent(new Event('scroll'));

    const longer: DiagramChatMessage[] = [
      ...conversation,
      { id: 'm3', role: 'user', parts: [{ type: 'text', text: 'More' }] },
    ];
    rerender(
      <AiChatPanel {...viewProps} chat={makeChat({ messages: longer })} onClose={vi.fn()} />,
    );
    expect(log.scrollTop).toBe(100);
  });
});

describe('AiChatPanel options menu', () => {
  test('copies the link and shows a check', async () => {
    const onCopyLink = vi.fn().mockResolvedValue(undefined);
    render(
      <AiChatPanel {...viewProps} onCopyLink={onCopyLink} chat={makeChat()} onClose={vi.fn()} />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'More options' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Copy link' }));
    expect(onCopyLink).toHaveBeenCalled();
    expect(screen.getByRole('menuitem', { name: 'Link copied' })).toBeInTheDocument();
  });

  test('switches to the floating view', async () => {
    const onViewChange = vi.fn();
    render(
      <AiChatPanel
        {...viewProps}
        onViewChange={onViewChange}
        chat={makeChat()}
        onClose={vi.fn()}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'More options' }));
    expect(screen.getByRole('menuitemradio', { name: 'Sidebar' })).toBeChecked();
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Floating' }));
    expect(onViewChange).toHaveBeenCalledWith('floating');
  });

  test('renders the floating layout', () => {
    render(<AiChatPanel {...viewProps} view="floating" chat={makeChat()} onClose={vi.fn()} />);
    expect(screen.getByRole('complementary', { name: 'AI chat' })).toHaveAttribute(
      'data-view',
      'floating',
    );
  });
});

describe('AiChatFab', () => {
  test('calls onClick', async () => {
    const onClick = vi.fn();
    render(<AiChatFab onClick={onClick} />);
    await userEvent.click(screen.getByRole('button', { name: 'Ask AI' }));
    expect(onClick).toHaveBeenCalled();
  });
});
