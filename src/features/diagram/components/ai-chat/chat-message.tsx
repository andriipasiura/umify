'use client';

import { Check, ChevronRight, Copy, Loader2, RotateCw, Undo2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { type DiagramChatMessage } from '@/features/diagram/ai/chat-tools';
import { type AppliedEdit } from '@/features/diagram/hooks/use-diagram-chat';
import { useDiagramStore } from '@/features/diagram/store/diagram-store';

import { ChatIconButton } from './chat-icon-button';

type EditPart = Extract<DiagramChatMessage['parts'][number], { type: 'tool-editDiagram' }>;

const UndoEditButton = ({ edit }: { edit: AppliedEdit }) => {
  const undoable = useDiagramStore((s) => s.past.at(-1) === edit.historyEntry);
  const undo = useDiagramStore((s) => s.undo);
  if (!undoable) return null;
  return (
    <Button type="button" variant="ghost" size="xs" onClick={undo}>
      <Undo2 />
      Undo
    </Button>
  );
};

const EditDiagramPart = ({ part, edit }: { part: EditPart; edit?: AppliedEdit }) => {
  switch (part.state) {
    case 'input-streaming':
    case 'input-available':
      return (
        <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
          <Loader2 className="size-3.5 motion-safe:animate-spin" />
          Editing diagram…
        </p>
      );
    case 'output-available': {
      const failed = !part.output.ok;
      return (
        <div className="flex items-center gap-1">
          <details className="group min-w-0 flex-1">
            <summary className="text-muted-foreground hover:text-foreground flex w-fit cursor-pointer list-none items-center gap-1 text-sm [&::-webkit-details-marker]:hidden">
              {failed ? 'Edit rejected' : 'Edited diagram'}
              <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" />
            </summary>
            <div className="text-muted-foreground mt-1 border-l pl-2 text-xs">
              {part.output.ok ? (
                <p>{part.output.summary}</p>
              ) : (
                <ul className="list-disc pl-4">
                  {part.output.errors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
            </div>
          </details>
          {edit && <UndoEditButton edit={edit} />}
        </div>
      );
    }
    case 'output-error':
      return <p className="text-destructive text-sm">Edit failed: {part.errorText}</p>;
    default:
      return null;
  }
};

const textOf = (message: DiagramChatMessage) =>
  message.parts
    .map((p) => (p.type === 'text' ? p.text : ''))
    .join('\n')
    .trim();

const COPIED_MS = 1500;

const CopyButton = ({ text }: { text: string }) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {}
  };

  return (
    <ChatIconButton label={copied ? 'Copied' : 'Copy'} size="icon-xs" onClick={() => void copy()}>
      {copied ? <Check /> : <Copy />}
    </ChatIconButton>
  );
};

type ChatMessageProps = {
  message: DiagramChatMessage;
  appliedEdits: Record<string, AppliedEdit>;
  showActions: boolean;
  onRetry?: VoidFunction;
};

export const ChatMessage = ({ message, appliedEdits, showActions, onRetry }: ChatMessageProps) => {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <p className="bg-muted max-w-[85%] rounded-2xl px-3 py-2 text-sm wrap-break-word whitespace-pre-wrap">
          {textOf(message)}
        </p>
      </div>
    );
  }

  const text = textOf(message);

  return (
    <div className="group/message flex flex-col gap-2">
      {message.parts.map((part, index) => {
        if (part.type === 'text') {
          return part.text ? (
            <p key={index} className="text-sm wrap-break-word whitespace-pre-wrap">
              {part.text}
            </p>
          ) : null;
        }
        if (part.type === 'tool-editDiagram') {
          return (
            <EditDiagramPart
              key={part.toolCallId}
              part={part}
              edit={appliedEdits[part.toolCallId]}
            />
          );
        }
        return null;
      })}
      {showActions && (text || onRetry) && (
        <div className="flex gap-0.5 opacity-0 transition-opacity group-hover/message:opacity-100 focus-within:opacity-100 max-md:opacity-100">
          {text && <CopyButton text={text} />}
          {onRetry && (
            <ChatIconButton label="Retry" size="icon-xs" onClick={onRetry}>
              <RotateCw />
            </ChatIconButton>
          )}
        </div>
      )}
    </div>
  );
};
