'use client';

import { ArrowUp, Square } from 'lucide-react';
import { type FormEvent, type KeyboardEvent, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { CHAT_TEXT_MAX } from '@/features/diagram/ai/chat-api.schema';

type ChatComposerProps = {
  busy: boolean;
  disabled: boolean;
  onSend: (text: string) => void;
  onStop: VoidFunction;
};

export const ChatComposer = ({ busy, disabled, onSend, onStop }: ChatComposerProps) => {
  const [value, setValue] = useState('');
  const canSend = !busy && !disabled && value.trim().length > 0;

  const submit = () => {
    if (!canSend) return;
    onSend(value);
    setValue('');
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <form onSubmit={onSubmit} className="p-3">
      <div className="bg-background focus-within:border-ring focus-within:ring-ring/50 rounded-xl border shadow-sm transition-shadow focus-within:ring-3">
        <Textarea
          autoFocus
          aria-label="Message UmiFy AI"
          placeholder="Ask UmiFy AI…"
          value={value}
          maxLength={CHAT_TEXT_MAX}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          className="max-h-40 min-h-10 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent"
        />
        <div className="flex justify-end p-1.5 pt-0">
          {busy ? (
            <Button
              type="button"
              size="icon-sm"
              variant="secondary"
              className="rounded-full"
              aria-label="Stop generating"
              onClick={onStop}
            >
              <Square className="size-3 fill-current" />
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon-sm"
              className="rounded-full"
              aria-label="Send message"
              disabled={!canSend}
            >
              <ArrowUp />
            </Button>
          )}
        </div>
      </div>
    </form>
  );
};
