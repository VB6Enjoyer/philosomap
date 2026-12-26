import { useEffect, useState } from 'react';
import { fetchJson } from '../data/fetchJson.ts';
import type { Details } from '../data/schema.ts';

export type DetailsState =
  | { status: 'loading' }
  | { status: 'loaded'; details: Details }
  | { status: 'failed'; message: string };

/**
 * Loads the drawer's text (`details.json`). Called once the map is up, so the
 * map never waits for it; a drawer opened before it arrives says it is loading.
 */
export function useDetails(): DetailsState {
  const [state, setState] = useState<DetailsState>({ status: 'loading' });
  useEffect(() => {
    let cancelled = false;
    fetchJson<Details>('/details.json').then(
      (details) => {
        if (!cancelled) setState({ status: 'loaded', details });
      },
      (error: unknown) => {
        if (cancelled) return;
        console.error('Could not load the descriptions:', error);
        setState({
          status: 'failed',
          message: error instanceof Error ? error.message : String(error),
        });
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}
