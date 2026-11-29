import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';

import { render, screen } from '@/test/render';

import { PreferencesProvider } from '../preferences-provider';
import { MiniMapSettings } from './minimap-settings';

const PREFS = {
  colorTheme: 'caffeine',
  autoSave: true,
  autoSaveInterval: 30,
  showMiniMap: false,
} as const;

describe('MiniMapSettings', () => {
  test('is off by default and saves the choice to a cookie', async () => {
    render(
      <PreferencesProvider initial={PREFS}>
        <MiniMapSettings />
      </PreferencesProvider>,
    );

    const toggle = screen.getByRole('switch', { name: 'Show minimap' });
    expect(toggle).not.toBeChecked();

    await userEvent.click(toggle);

    expect(toggle).toBeChecked();
    expect(document.cookie).toContain('ui-show-minimap=true');
  });
});
