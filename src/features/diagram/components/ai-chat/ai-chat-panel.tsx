'use client';

import { ChevronsRight, Loader2, LogIn, MessageSquarePlus, RotateCw } from 'lucide-react';
import Link from 'next/link';
import { type KeyboardEvent, useEffect, useRef } from 'react';

import { AiMark } from '@/components/icons/ai-mark';
import { Button } from '@/components/ui/button';
import { TooltipProvider } from '@/components/ui/tooltip';
import { type UseDiagramChatResult } from '@/features/diagram/hooks/use-diagram-chat';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

import { ChatComposer } from './chat-composer';
import { ChatIconButton } from './chat-icon-button';
import { ChatMessage } from './chat-message';
import { ChatOptionsMenu, type ChatView } from './chat-options-menu';

export const CHAT_EXAMPLES = [
  'Add an Admin actor who manages users',
  'Which use cases does each actor have?',
  'Remove actors that have no use cases',
] as const;

const STICK_THRESHOLD_PX = 48;

const formatTime = (ms: number) =>
  new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

type ChatErrorNoticeProps = Pick<UseDiagramChatResult, 'error' | 'retry'>;

const ChatErrorNotice = ({ error, retry }: ChatErrorNoticeProps) => {
  if (!error) return null;
  return (
    <div role="alert" className="bg-muted/50 flex flex-col gap-2 rounded-lg border p-3 text-sm">
      <p className="text-muted-foreground">
        {error.message}
        {error.kind === 'rate_limited' &&
          error.retryAt &&
          ` Available at ${formatTime(error.retryAt)}.`}
      </p>
      {error.kind === 'unauthorized' && (
        <Button asChild size="sm" className="w-fit">
          <Link href={routes.signIn}>
            <LogIn />
            Sign in
          </Link>
        </Button>
      )}
      {error.kind === 'other' && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="w-fit"
          onClick={() => void retry()}
        >
          <RotateCw />
          Retry
        </Button>
      )}
    </div>
  );
};

const VIEW_CLASS: Record<ChatView, string> = {
  sidebar: 'w-[380px] shrink-0 border-l',
  floating:
    'absolute right-4 bottom-4 z-20 h-[min(640px,calc(100%-2rem))] w-[380px] overflow-hidden rounded-xl border shadow-2xl',
};

type AiChatPanelProps = {
  chat: UseDiagramChatResult;
  view: ChatView;
  onViewChange: (view: ChatView) => void;
  onCopyLink: () => Promise<void>;
  onClose: () => void;
};

export const AiChatPanel = ({
  chat,
  view,
  onViewChange,
  onCopyLink,
  onClose,
}: AiChatPanelProps) => {
  const { messages, status, busy, error, appliedEdits, send, stop, retry, reset } = chat;
  const logRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  useEffect(() => {
    const log = logRef.current;
    if (log && stickToBottom.current) log.scrollTop = log.scrollHeight;
  }, [messages, status, error]);

  const onScroll = () => {
    const log = logRef.current;
    if (!log) return;
    stickToBottom.current =
      log.scrollHeight - log.scrollTop - log.clientHeight <= STICK_THRESHOLD_PX;
  };

  const sendAndFollow = (text: string) => {
    stickToBottom.current = true;
    send(text);
  };

  const retryAndFollow = () => {
    stickToBottom.current = true;
    retry();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
    }
  };

  const empty = messages.length === 0;
  const blocked = error?.kind === 'rate_limited' || error?.kind === 'unauthorized';

  return (
    <TooltipProvider delayDuration={400}>
      <aside
        aria-label="AI chat"
        onKeyDown={onKeyDown}
        data-view={view}
        className={cn(
          'bg-background flex flex-col max-md:fixed max-md:inset-0 max-md:z-50 max-md:h-full max-md:w-full max-md:rounded-none max-md:border-0',
          VIEW_CLASS[view],
        )}
      >
        <header className="flex h-12 shrink-0 items-center gap-1 px-3">
          <AiMark />
          <h2 className="flex-1 truncate text-sm font-medium">UmiFy AI</h2>
          <ChatIconButton label="New chat" disabled={empty} onClick={reset}>
            <MessageSquarePlus />
          </ChatIconButton>
          <ChatOptionsMenu view={view} onViewChange={onViewChange} onCopyLink={onCopyLink} />
          <ChatIconButton label="Close AI chat" onClick={onClose}>
            <ChevronsRight />
          </ChatIconButton>
        </header>

        <div
          ref={logRef}
          role="log"
          aria-live="polite"
          aria-busy={busy}
          onScroll={onScroll}
          className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-2"
        >
          {empty && (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
              <AiMark className="text-muted-foreground size-7" />
              <p className="text-muted-foreground text-sm">
                Ask about this diagram or describe a change.
              </p>
              <ul className="flex flex-col items-center gap-1.5" aria-label="Example requests">
                {CHAT_EXAMPLES.map((example) => (
                  <li key={example}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-full"
                      disabled={busy || blocked}
                      onClick={() => sendAndFollow(example)}
                    >
                      {example}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {messages.map((message, index) => (
            <ChatMessage
              key={message.id}
              message={message}
              appliedEdits={appliedEdits}
              showActions={!busy || index < messages.length - 1}
              onRetry={
                !busy && message.role === 'assistant' && index === messages.length - 1
                  ? retryAndFollow
                  : undefined
              }
            />
          ))}
          {status === 'submitted' && (
            <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
              <Loader2 className="size-3.5 motion-safe:animate-spin" />
              Thinking…
            </p>
          )}
          <ChatErrorNotice error={error} retry={retryAndFollow} />
        </div>

        <ChatComposer
          busy={busy}
          disabled={blocked}
          onSend={sendAndFollow}
          onStop={() => void stop()}
        />
      </aside>
    </TooltipProvider>
  );
};
