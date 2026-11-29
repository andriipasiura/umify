import { cn } from '@/lib/utils';

import { MiFyGlyphs, SKEW, STROKE, UGlyph } from './umify-glyphs';

type UmifyLogoProps = { className?: string };

export const UmifyLogo = ({ className }: UmifyLogoProps) => (
  <svg
    role="img"
    aria-label="UmiFy"
    viewBox="4 3 106 30"
    overflow="visible"
    className={cn('text-foreground h-7 w-auto shrink-0', className)}
  >
    <g transform={SKEW} fill="none" stroke="currentColor" strokeWidth={STROKE}>
      <UGlyph />
      <MiFyGlyphs />
    </g>
  </svg>
);
