'use client';

import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

import { usePreferences } from '../preferences-provider';

const LABEL = 'Show minimap';
const HINT = 'Overview of the whole diagram in the corner of the canvas.';

export const MiniMapSettings = () => {
  const { showMiniMap, setShowMiniMap } = usePreferences();

  return (
    <div className="flex items-center justify-between gap-4 p-4">
      <div className="flex flex-col gap-0.5">
        <Label htmlFor="show-minimap" className="text-sm font-medium">
          {LABEL}
        </Label>
        <p className="text-muted-foreground text-xs">{HINT}</p>
      </div>
      <Switch id="show-minimap" checked={showMiniMap} onCheckedChange={setShowMiniMap} />
    </div>
  );
};
