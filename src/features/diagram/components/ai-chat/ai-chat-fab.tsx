'use client';

import { AiMark } from '@/components/icons/ai-mark';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

type AiChatFabProps = {
  onClick: VoidFunction;
  autoFocus?: boolean;
  className?: string;
};

export const AiChatFab = ({ onClick, autoFocus, className }: AiChatFabProps) => (
  <TooltipProvider delayDuration={400}>
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label="Ask AI"
          autoFocus={autoFocus}
          onClick={onClick}
          className={cn(
            'bg-background text-foreground focus-visible:ring-ring/50 absolute right-4 bottom-4 z-10 flex size-12 cursor-pointer items-center justify-center rounded-full border shadow-lg transition outline-none hover:shadow-xl focus-visible:ring-3 motion-safe:hover:scale-105 max-md:bottom-20',
            className,
          )}
        >
          <AiMark className="size-6" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="left">Ask AI</TooltipContent>
    </Tooltip>
  </TooltipProvider>
);
