'use client';

import { Plus } from 'lucide-react';

import { AiMark } from '@/components/icons/ai-mark';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { CreateDialogs, useCreateDialogs } from './create-dialogs';

const NEW_LABEL = 'New diagram';
const CREATE_MENU_LABEL = 'Create diagram';
const GENERATE_LABEL = 'Generate';
const BLANK_LABEL = 'Blank diagram';
const GENERATE_AI_LABEL = 'Generate with AI';

export const DiagramCreateActions = () => {
  const { open, openCreate, openGenerate, close } = useCreateDialogs();

  return (
    <>
      <div className="hidden items-center gap-2 md:flex">
        <Button variant="outline" onClick={openGenerate}>
          <AiMark />
          {GENERATE_LABEL}
        </Button>
        <Button onClick={openCreate}>
          <Plus />
          {NEW_LABEL}
        </Button>
      </div>

      <div className="fixed right-6 bottom-6 z-20 md:hidden">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="icon"
              className="size-14 rounded-full shadow-lg"
              aria-label={CREATE_MENU_LABEL}
            >
              <Plus className="size-6" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="w-48">
            <DropdownMenuItem onSelect={openCreate}>
              <Plus />
              {BLANK_LABEL}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={openGenerate}>
              <AiMark />
              {GENERATE_AI_LABEL}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <CreateDialogs open={open} onClose={close} />
    </>
  );
};
