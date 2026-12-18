import { useEffect, useState } from 'react';
import { landPath } from './geography.ts';

/**
 * The land outline as SVG path data in map units, loaded the first time it is
 * wanted: most visits never open the geography layout, so it is left out of
 * the main bundle. Null until it arrives, and while it is not wanted.
 */
export function useLandPath(wanted: boolean): string | null {
  const [path, setPath] = useState<string | null>(null);
  useEffect(() => {
    if (!wanted || path !== null) return;
    let cancelled = false;
    import('../../data/geo/land.json')
      .then(({ default: land }) => {
        if (!cancelled) setPath(landPath(land.rings));
      })
      // The thinkers are placed without it; only the backdrop is missing.
      .catch((error: unknown) => console.warn('Could not load the land outline:', error));
    return () => {
      cancelled = true;
    };
  }, [wanted, path]);
  return wanted ? path : null;
}
