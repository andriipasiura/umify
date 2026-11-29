import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('@/features/diagram/hooks/use-diagram-chat', () => ({
  useDiagramChat: () => ({
    messages: [],
    status: 'ready',
    busy: false,
    error: null,
    appliedEdits: {},
    send: vi.fn(),
    stop: vi.fn(),
    retry: vi.fn(),
    reset: vi.fn(),
  }),
}));

import { render, screen, type UrlUpdateEvent } from '@/test/render';

import { AiChat, aiChatLink } from './ai-chat';

beforeEach(() => {
  window.localStorage.clear();
});

describe('AiChat', () => {
  test('opens from the ?ai=open link in the remembered view', () => {
    window.localStorage.setItem('umify:ai-chat-view', 'floating');
    render(<AiChat diagramId="d1" />, { nuqs: { searchParams: '?ai=open' } });
    expect(screen.getByRole('complementary', { name: 'AI chat' })).toHaveAttribute(
      'data-view',
      'floating',
    );
  });

  test('the button opens the panel and puts it in the URL', async () => {
    const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();
    render(<AiChat diagramId="d1" />, { nuqs: { onUrlUpdate } });

    await userEvent.click(screen.getByRole('button', { name: 'Ask AI' }));
    expect(screen.getByRole('complementary', { name: 'AI chat' })).toBeInTheDocument();
    expect(onUrlUpdate.mock.calls.at(-1)?.[0].queryString).toBe('?ai=open');
  });

  test('remembers the chosen view', async () => {
    render(<AiChat diagramId="d1" />, { nuqs: { searchParams: '?ai=open' } });
    await userEvent.click(screen.getByRole('button', { name: 'More options' }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Floating' }));
    expect(window.localStorage.getItem('umify:ai-chat-view')).toBe('floating');
  });

  test('builds the shareable link', () => {
    expect(aiChatLink('https://umify.app', 'd1')).toBe('https://umify.app/diagrams/d1?ai=open');
  });
});
