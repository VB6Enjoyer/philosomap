import { useSyncExternalStore } from 'react';
import { paletteOf, type Palette } from '../map/palettes.ts';
import { DISPLAY_CHANGE_EVENT, currentDisplay } from './current.ts';
import type { Display } from './options.ts';

let latest: Display | undefined;

/** The same object until something in it changes, as React needs. */
function snapshot(): Display {
  const now = currentDisplay();
  if (!latest || JSON.stringify(now) !== JSON.stringify(latest)) latest = now;
  return latest;
}

function subscribe(onChange: () => void): () => void {
  document.addEventListener(DISPLAY_CHANGE_EVENT, onChange);
  return () => document.removeEventListener(DISPLAY_CHANGE_EVENT, onChange);
}

/** How the reader wants the site shown, up to date with the display dialog. */
export function useDisplay(): Display {
  return useSyncExternalStore(subscribe, snapshot);
}

/** The map's colours for the reader's theme and colour vision. */
export function usePalette(): Palette {
  return paletteOf(useDisplay());
}
