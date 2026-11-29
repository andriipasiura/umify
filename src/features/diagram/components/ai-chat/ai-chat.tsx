'use client';

import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useState } from 'react';

import { useDiagramChat } from '@/features/diagram/hooks/use-diagram-chat';
import { useIsMounted } from '@/hooks/use-is-mounted';
import { routes } from '@/lib/routes';

import { AiChatFab } from './ai-chat-fab';
import { AiChatPanel } from './ai-chat-panel';
import { CHAT_VIEWS, type ChatView } from './chat-options-menu';

export const AI_CHAT_PARAM = 'ai';
const AI_CHAT_OPEN = 'open';
const VIEW_STORAGE_KEY = 'umify:ai-chat-view';

const readView = (): ChatView => {
  if (typeof window === 'undefined') return 'sidebar';
  const stored = window.localStorage.getItem(VIEW_STORAGE_KEY);
  return CHAT_VIEWS.find((v) => v === stored) ?? 'sidebar';
};

export const aiChatLink = (origin: string, diagramId: string) =>
  `${origin}${routes.diagram(diagramId)}?${AI_CHAT_PARAM}=${AI_CHAT_OPEN}`;

type AiChatProps = {
  diagramId: string;
};

export const AiChat = ({ diagramId }: AiChatProps) => {
  const [param, setParam] = useQueryState(AI_CHAT_PARAM, parseAsStringLiteral([AI_CHAT_OPEN]));
  const [view, setView] = useState<ChatView>(readView);
  const [closedByUser, setClosedByUser] = useState(false);
  const chat = useDiagramChat(diagramId);
  const mounted = useIsMounted();

  const changeView = (next: ChatView) => {
    setView(next);
    window.localStorage.setItem(VIEW_STORAGE_KEY, next);
  };

  const copyLink = () =>
    navigator.clipboard.writeText(aiChatLink(window.location.origin, diagramId));

  if (mounted && param === AI_CHAT_OPEN) {
    return (
      <AiChatPanel
        chat={chat}
        view={view}
        onViewChange={changeView}
        onCopyLink={copyLink}
        onClose={() => {
          void setParam(null);
          setClosedByUser(true);
        }}
      />
    );
  }

  return <AiChatFab autoFocus={closedByUser} onClick={() => void setParam(AI_CHAT_OPEN)} />;
};
