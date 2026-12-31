import { useEffect, useState } from 'react';
import { fetchJson } from '../data/fetchJson.ts';
import type { Quotations } from './compile.ts';

const NONE: Quotations = {};
/** Shared by every list of relations, so the file is fetched once. */
let download: Promise<Quotations> | undefined;

/**
 * Loads the quoted passages when the first list of relations is shown. Until
 * they arrive, or if they do not, citations are shown without them.
 */
export function useQuotations(): Quotations {
  const [quotations, setQuotations] = useState(NONE);
  useEffect(() => {
    let cancelled = false;
    download ??= fetchJson<Quotations>('/quotations.json');
    download.then(
      (loaded) => {
        if (!cancelled) setQuotations(loaded);
      },
      (error: unknown) => {
        download = undefined;
        console.error('Could not load the quoted passages:', error);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);
  return quotations;
}
