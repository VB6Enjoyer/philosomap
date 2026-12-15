import { useEffect, useState } from 'react';
import type { Graph } from './data/schema.ts';

type LoadState =
  | { status: 'loading' }
  | { status: 'loaded'; graph: Graph }
  | { status: 'failed'; message: string };

/** Placeholder until the map canvas lands: proves graph.json is built and served. */
export function App() {
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    fetch('/graph.json')
      .then((response) => {
        if (!response.ok) throw new Error(`graph.json: HTTP ${response.status}`);
        return response.json() as Promise<Graph>;
      })
      .then((graph) => setState({ status: 'loaded', graph }))
      .catch((error: unknown) =>
        setState({
          status: 'failed',
          message: error instanceof Error ? error.message : String(error),
        }),
      );
  }, []);

  return (
    <main>
      <h1>Philosomap</h1>
      {state.status === 'loading' && <p>Loading…</p>}
      {state.status === 'failed' && <p role="alert">Could not load the map: {state.message}</p>}
      {state.status === 'loaded' && (
        <p>
          {state.graph.thinkers.length} thinkers and {state.graph.edges.length} relations loaded.
        </p>
      )}
    </main>
  );
}
