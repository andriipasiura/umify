'use client';

import { Check, Ellipsis, Link, PanelRight, PictureInPicture2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { ChatIconButton } from './chat-icon-button';

export const CHAT_VIEWS = ['sidebar', 'floating'] as const;
export type ChatView = (typeof CHAT_VIEWS)[number];

const COPIED_MS = 1500;

type ChatOptionsMenuProps = {
  view: ChatView;
  onViewChange: (view: ChatView) => void;
  onCopyLink: () => Promise<void>;
};

export const ChatOptionsMenu = ({ view, onViewChange, onCopyLink }: ChatOptionsMenuProps) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copyLink = async (e: Event) => {
    e.preventDefault();
    try {
      await onCopyLink();
      setCopied(true);
    } catch {}
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <ChatIconButton label="More options">
          <Ellipsis />
        </ChatIconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onSelect={(e) => void copyLink(e)}>
          {copied ? <Check /> : <Link />}
          {copied ? 'Link copied' : 'Copy link'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={view}
          onValueChange={(value) => onViewChange(value as ChatView)}
        >
          <DropdownMenuRadioItem value="sidebar">
            <PanelRight />
            Sidebar
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="floating">
            <PictureInPicture2 />
            Floating
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
