/** The data the games ask about, downloaded once however many are played. */
import { fetchJson } from '../data/fetchJson.ts';
import { indexGraph, type GraphIndex } from '../data/graphIndex.ts';
import type { Details, Graph } from '../data/schema.ts';
import { fetchWorldOutline } from './guessr/outline.ts';

export const loadIndex = onceDone(async (): Promise<GraphIndex> =>
  indexGraph(await fetchJson<Graph>('/graph.json')),
);
export const loadDetails = onceDone(() => fetchJson<Details>('/details.json'));
export const loadWorldOutline = onceDone(fetchWorldOutline);

/** Runs `load` the first time it is needed, and again only after it has failed. */
function onceDone<T>(load: () => Promise<T>): () => Promise<T> {
  let loading: Promise<T> | null = null;
  return () => {
    loading ??= load().catch((error: unknown) => {
      loading = null;
      throw error;
    });
    return loading;
  };
}
