import { type SVGProps } from 'react';

import { cn } from '@/lib/utils';

export const AiMark = ({ className, ...props }: SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={cn('size-4 shrink-0', className)}
    {...props}
  >
    <path
      d="M8.6 4.5 6.7 13.2c-.8 3.6 1 6.3 4.3 6.3 3.2 0 5.2-2.3 6-5.9l1-5.1"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M20.5 1c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5Z"
      fill="currentColor"
    />
  </svg>
);
