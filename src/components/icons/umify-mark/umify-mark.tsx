import { SKEW, STROKE, UGlyph } from '@/components/icons/umify-logo/umify-glyphs';
import { cn } from '@/lib/utils';

type UmifyMarkProps = { className?: string };

export const UmifyMark = ({ className }: UmifyMarkProps) => (
  <svg
    aria-hidden="true"
    viewBox="4 3 24 30"
    className={cn('text-foreground h-7 w-auto shrink-0', className)}
  >
    <g transform={SKEW} fill="none" stroke="currentColor" strokeWidth={STROKE}>
      <UGlyph />
    </g>
  </svg>
);
