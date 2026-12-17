import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchJson } from './data/fetchJson.ts';
import { indexGraph, type GraphIndex } from './data/graphIndex.ts';
import type { Graph } from './data/schema.ts';
import { Controls, type LayoutMode, type OpenPanel } from './Controls.tsx';
import { Drawer } from './details/Drawer.tsx';
import { useDetails } from './details/useDetails.ts';
import {
  applyFilters,
  countActiveFilters,
  NO_FILTERS,
  type Filters,
  type Visible,
} from './explore/filters.ts';
import { neighbourhood } from './explore/neighbourhood.ts';
import { pageTitle } from './pageTitle.ts';
import { shortestPath, type PathStep } from './explore/path.ts';
import { Legend } from './Legend.tsx';
import { buildMapGraph } from './map/buildMapGraph.ts';
import { MapCanvas } from './map/MapCanvas.tsx';
import { MapUnavailable } from './MapUnavailable.tsx';
import { timelineLayout } from './map/timeline.ts';
import { supportsWebGl2 } from './map/webgl.ts';
import { parseHash } from './route.ts';
import { useHashSelection } from './useHashSelection.ts';

type LoadState =
  | { status: 'loading' }
  | { status: 'loaded'; index: GraphIndex }
  | { status: 'failed'; message: string };

export function App() {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  // Checked once: sigma cannot draw without it, and would otherwise throw on mount.
  const [canDrawMap] = useState(supportsWebGl2);

  useEffect(() => {
    if (!canDrawMap) return;
    fetchJson<Graph>('/graph.json')
      .then((graph) => setState({ status: 'loaded', index: indexGraph(graph) }))
      .catch((error: unknown) =>
        setState({
          status: 'failed',
          message: error instanceof Error ? error.message : String(error),
        }),
      );
  }, [canDrawMap]);

  if (!canDrawMap) return <MapUnavailable selection={parseHash(window.location.hash)} />;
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
  const timeline = useMemo(() => timelineLayout(index.graph), [index]);
  const details = useDetails();
  const [selection, select] = useHashSelection();
  useEffect(() => {
    document.title = pageTitle(index, selection);
  }, [index, selection]);
  const selectedThinker = selection?.kind === 'thinker' ? selection.id : null;

  const [layout, setLayout] = useState<LayoutMode>('constellation');
  const [panel, setPanel] = useState<OpenPanel>(null);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [focusDepth, setFocusDepth] = useState(0);
  const [pathEnds, setPathEnds] = useState<PathEnds>({ fromId: null, toId: null });
  const [hiddenByZoom, setHiddenByZoom] = useState(0);

  const filtered = useMemo(() => applyFilters(index.graph, filters), [index, filters]);
  const focusId =
    focusDepth > 0 && selectedThinker && filtered.thinkers.has(selectedThinker)
      ? selectedThinker
      : null;
  const visible = useMemo(
    () => (focusId ? neighbourhood(filtered, focusId, focusDepth) : filtered),
    [filtered, focusId, focusDepth],
  );
  const path = useMemo(() => {
    if (panel !== 'path' || !pathEnds.fromId || !pathEnds.toId) return undefined;
    return shortestPath(visible.edges, pathEnds.fromId, pathEnds.toId);
  }, [panel, pathEnds, visible]);
  const frameIds = useMemo(
    () => cameraTargets(path, focusId ? visible : null, selectedThinker),
    [path, focusId, visible, selectedThinker],
  );

  const selectThinker = useCallback(
    (id: string | null) => select(id ? { kind: 'thinker', id } : null),
    [select],
  );
  const closeDrawer = useCallback(() => select(null), [select]);
  const openPanel = (next: OpenPanel) => {
    if (next === 'path' && !pathEnds.fromId && selectedThinker) {
      setPathEnds({ fromId: selectedThinker, toId: pathEnds.toId });
    }
    setPanel(next);
  };
  const drawerRef = useRef<HTMLElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const legendRef = useRef<HTMLDetailsElement>(null);
  const obstacleRefs = useMemo(() => [drawerRef, controlsRef, legendRef], []);

  return (
    <div className="app">
      <MapCanvas
        graph={mapGraph}
        selectedId={selectedThinker}
        onSelect={selectThinker}
        obstacleRefs={obstacleRefs}
        visible={visible}
        path={path ?? null}
        positions={layout === 'timeline' ? timeline.positions : index.graph.positions}
        frameIds={frameIds}
        timeline={layout === 'timeline' ? timeline : null}
        onHiddenByZoomChange={setHiddenByZoom}
      />
      <Controls
        ref={controlsRef}
        index={index}
        onSelect={select}
        layout={layout}
        onLayoutChange={setLayout}
        panel={panel}
        onPanelChange={openPanel}
        filters={filters}
        onFiltersChange={setFilters}
        shownCount={visible.thinkers.size}
        focusDepth={focusDepth}
        onFocusDepthChange={setFocusDepth}
        canFocus={selectedThinker !== null}
        pathEnds={pathEnds}
        onPathEndsChange={(fromId, toId) => setPathEnds({ fromId, toId })}
        path={path}
        narrowed={countActiveFilters(filters) > 0 || focusId !== null}
        hiddenByZoom={hiddenByZoom}
      />
      <Legend ref={legendRef} eras={index.graph.eras} />
      {selection && (
        <Drawer
          ref={drawerRef}
          index={index}
          selection={selection}
          details={details}
          onClose={closeDrawer}
        />
      )}
    </div>
  );
}

interface PathEnds {
  fromId: string | null;
  toId: string | null;
}

/** What the camera should show: the path, else the focused neighbourhood, else the selection. */
function cameraTargets(
  path: PathStep[] | null | undefined,
  focused: Visible | null,
  selectedId: string | null,
): string[] {
  if (path && path.length > 0) return [path[0]!.from, ...path.map((step) => step.to)];
  if (focused) return [...focused.thinkers].sort();
  return selectedId ? [selectedId] : [];
}
