import { useEffect, useMemo, useState } from 'react';
import type { Display } from '../display/options.ts';
import { useDisplay } from '../display/useDisplay.ts';
import { DYSLEXIC_FAMILY, mapLook, type MapLook } from './look.ts';
import { NODE_LABEL_SIZE } from './theme.ts';

/** The look for the reader's display options, following them as they change. */
export function useMapLook(): MapLook {
  const display = useDisplay();
  const isFontReady = useFontReady(display.font);
  return useMemo(
    () => mapLook(isFontReady ? display : { ...display, font: 'standard' }),
    [display, isFontReady],
  );
}

/** Letters from both files that names on the map need: plain, and with marks such as macrons. */
const FONT_SAMPLE = 'Aā';

/**
 * Whether the map can draw in `font`. Unlike the page, it draws each letter
 * once and keeps it, so a font still downloading would be replaced for good.
 */
function useFontReady(font: Display['font']): boolean {
  const [isLoaded, setIsLoaded] = useState(false);
  const isWanted = font === 'dyslexic';
  useEffect(() => {
    if (!isWanted || isLoaded) return;
    let cancelled = false;
    document.fonts
      .load(`${NODE_LABEL_SIZE}px ${DYSLEXIC_FAMILY}`, FONT_SAMPLE)
      .then(() => {
        if (!cancelled) setIsLoaded(true);
      })
      // The names stay in the standard font; everything else works.
      .catch((error: unknown) => console.warn('Could not load the OpenDyslexic font:', error));
    return () => {
      cancelled = true;
    };
  }, [isWanted, isLoaded]);
  return !isWanted || isLoaded;
}
