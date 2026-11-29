'use client';

import { type ComponentProps } from 'react';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

type ChatIconButtonProps = ComponentProps<typeof Button> & {
  label: string;
  side?: ComponentProps<typeof TooltipContent>['side'];
};

export const ChatIconButton = ({
  label,
  side = 'bottom',
  variant = 'ghost',
  size = 'icon-sm',
  ...props
}: ChatIconButtonProps) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button type="button" variant={variant} size={size} aria-label={label} {...props} />
    </TooltipTrigger>
    <TooltipContent side={side}>{label}</TooltipContent>
  </Tooltip>
);
