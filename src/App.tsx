import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { indexGraph, type GraphIndex } from './data/graphIndex.ts';
import type { Graph } from './data/schema.ts';
import { Drawer } from './details/Drawer.tsx';
import { Legend } from './Legend.tsx';
import { buildMapGraph } from './map/buildMapGraph.ts';
import { MapCanvas } from './map/MapCanvas.tsx';
import { useHashSelection } from './useHashSelection.ts';

type LoadState =
  | { status: 'loading' }
  | { status: 'loaded'; index: GraphIndex }
  | { status: 'failed'; message: string };

export function App() {
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    fetch('/graph.json')
      .then((response) => {
        if (!response.ok) throw new Error(`graph.json: HTTP ${response.status}`);
        return response.json() as Promise<Graph>;
      })
      .then((graph) => setState({ status: 'loaded', index: indexGraph(graph) }))
      .catch((error: unknown) =>
        setState({
          status: 'failed',
          message: error instanceof Error ? error.message : String(error),
        }),
      );
  }, []);

  if (state.status === 'loading') return <p className="status">Loading the map…</p>;
  if (state.status === 'failed') {
    return (
      <p className="status" role="alert">
        Could not load the map: {state.message}
      </p>
    );
  }
  return <MapView index={state.index} />;
}

function MapView({ index }: { index: GraphIndex }) {
  const mapGraph = useMemo(() => buildMapGraph(index.graph), [index]);
  const [selection, select] = useHashSelection();
  const selectedThinker = selection?.kind === 'thinker' ? selection.id : null;

  const selectThinker = useCallback(
    (id: string | null) => select(id ? { kind: 'thinker', id } : null),
    [select],
  );
  const closeDrawer = useCallback(() => select(null), [select]);
  const drawerRef = useRef<HTMLElement>(null);

  return (
    <div className="app">
      <header className="app-header">
        <h1>Philosomap</h1>
        <p>
          {index.graph.thinkers.length} thinkers · {index.graph.edges.length} relations
        </p>
      </header>
      <MapCanvas
        graph={mapGraph}
        selectedId={selectedThinker}
        onSelect={selectThinker}
        overlayRef={drawerRef}
      />
      <Legend eras={index.graph.eras} />
      {selection && (
        <Drawer ref={drawerRef} index={index} selection={selection} onClose={closeDrawer} />
      )}
    </div>
  );
}
