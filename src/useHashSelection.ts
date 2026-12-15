import { useCallback, useEffect, useState } from 'react';
import { parseHash, toHash, type Selection } from './route.ts';

/** The current selection, kept in the URL hash so back/forward and shared links work. */
export function useHashSelection(): [Selection | null, (selection: Selection | null) => void] {
  const [selection, setSelection] = useState(() => parseHash(window.location.hash));

  useEffect(() => {
    const syncFromHash = () => setSelection(parseHash(window.location.hash));
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const select = useCallback((next: Selection | null) => {
    window.location.hash = toHash(next);
  }, []);

  return [selection, select];
}
