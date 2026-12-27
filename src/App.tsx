import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchJson } from './data/fetchJson.ts';
import { indexGraph, type GraphIndex } from './data/graphIndex.ts';
import { logDataProblems } from './data/problemLog.ts';
import type { Details, Graph } from './data/schema.ts';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { Controls } from './Controls.tsx';
import { randomThinker } from './explore/random.ts';
import { Drawer } from './details/Drawer.tsx';
import { useDetails } from './details/useDetails.ts';
import { useDrawerFocus } from './details/useDrawerFocus.ts';
import { comparisonSteps } from './explore/compare.ts';
import { conceptYear, shownConcepts, type ConceptOverlay } from './explore/concepts.ts';
import {
  areConnectionsCrowded,
  conceptsWithoutConnections,
  withoutConnections,
} from './explore/connections.ts';
import { applyFilters, countActiveFilters, type Visible } from './explore/filters.ts';
import { lineage } from './explore/lineage.ts';
import { TimeBar } from './explore/TimeBar.tsx';
import { startTour, tourStep, toursInOrder, type TourMove } from './explore/tours.ts';
import { bornBy, latestBorn } from './explore/yearSlider.ts';
import { neighbourhood } from './explore/neighbourhood.ts';
import { pageTitle } from './pageTitle.ts';
import { shortestPath, type PathStep } from './explore/path.ts';
import { onlyFavorites, withProminentFavorites } from './favorites/onMap.ts';
import { offerFavorites } from './favorites/offer.ts';
import { linkedFavorites } from './favorites/transfer.ts';
import { useFavorites } from './favorites/useFavorites.ts';
import { Legend } from './Legend.tsx';
import { useLegendMaxHeight } from './legendFit.ts';
import { afterPaint } from './loading/afterPaint.ts';
import { LoadingScreen } from './loading/LoadingScreen.tsx';
import type { LoadingStage } from './loading/progress.ts';
import { buildMapGraph } from './map/buildMapGraph.ts';
import { geographyLayout, placedOnly, shownPlaces } from './map/geography.ts';
import { influenceSizes } from './map/influence.ts';
import { lineageLayout } from './map/lineageLayout.ts';
import { MapCanvas, type MapHandle } from './map/MapCanvas.tsx';
import { MapUnavailable } from './MapUnavailable.tsx';
import { useLandPath } from './map/useLandPath.ts';
import { useMapLook } from './map/useMapLook.ts';
import { conceptBand, estimatedBirthYear, timelineLayout } from './map/timeline.ts';
import { supportsWebGl2 } from './map/webgl.ts';
import { parseHash } from './route.ts';
import type { SuggestPrefill } from './suggest/SuggestPanel.tsx';
import { INDEX_PAGE_PATH } from './textPages.ts';
import { findEntry } from './namedEntry.ts';
import { recent } from './recent/recent.ts';
import { openPictureChoiceDialog } from './picture/dialog.ts';
import { siteOrigin } from './siteOrigin.ts';
import { mapLook } from './map/look.ts';
import type { MapArea, MapScene } from './map/mapScene.ts';
import { currentDisplay } from './display/current.ts';
import { useMapLocation } from './useMapLocation.ts';
import type { LayoutMode, MapViewState, OpenPanel, PathEnds } from './view.ts';

/** Layouts that draw concepts: lineage and geography are about people alone. */
const CONCEPT_LAYOUTS: ReadonlySet<LayoutMode> = new Set(['constellation', 'timeline']);

/** How many of the most recently born thinkers the timeline keeps in view while the slider moves. */
const TIMELINE_FOLLOW_COUNT = 6;

const NONE: ReadonlySet<string> = new Set();

type LoadState =
  LoadingStage | { stage: 'loaded'; index: GraphIndex } | { stage: 'failed'; message: string };

export function App() {
  const [state, setState] = useState<LoadState>({ stage: 'downloading', share: null });
  // The map takes a moment to draw after its data is in; the loading screen covers it until then.
  const [isDrawn, setIsDrawn] = useState(false);
  const onDrawn = useCallback(() => setIsDrawn(true), []);
  // Checked once: sigma cannot draw without it, and would otherwise throw on mount.
  const [canDrawMap] = useState(supportsWebGl2);

  useEffect(() => {
    if (!canDrawMap) return;
    let cancelled = false;
    const report = (next: LoadState) => {
      if (!cancelled) setState(next);
    };
    loadGraph(report).catch((error: unknown) => {
      console.error('Could not load the map:', error);
      report({ stage: 'failed', message: error instanceof Error ? error.message : String(error) });
    });
    return () => {
      cancelled = true;
    };
  }, [canDrawMap]);

  const linked = parseHash(window.location.hash);
  if (!canDrawMap) {
    return (
      <MapUnavailable selection={linked}>
        The map needs WebGL 2, which this browser is not providing. It may be switched off in the
        browser’s settings, blocked by a privacy setting or extension, or unavailable while hardware
        acceleration is off.
      </MapUnavailable>
    );
  }
  if (state.stage === 'failed') {
    return (
      <MapUnavailable selection={linked} canRetry>
        Could not load the map: {state.message}
      </MapUnavailable>
    );
  }
  const loading: LoadingStage = state.stage === 'loaded' ? { stage: 'drawing' } : state;
  return (
    <ErrorBoundary
      fallback={
        <MapUnavailable selection={linked} canRetry>
          Something in the map broke, and it can’t be shown.
        </MapUnavailable>
      }
    >
      {state.stage === 'loaded' && <MapView index={state.index} onDrawn={onDrawn} />}
      {!isDrawn && <LoadingScreen loading={loading} />}
    </ErrorBoundary>
  );
}

async function loadGraph(onChange: (state: LoadState) => void): Promise<void> {
  const graph = await fetchJson<Graph>('/graph.json', {
    expectedBytes: __GRAPH_BYTES__,
    onProgress: (share) => onChange({ stage: 'downloading', share }),
  });
  logDataProblems(graph.problems);
  onChange({ stage: 'drawing' });
  // Building the map blocks the page, so let it show the last step first.
  await afterPaint();
  onChange({ stage: 'loaded', index: indexGraph(graph) });
}

function MapView({ index, onDrawn }: { index: GraphIndex; onDrawn: () => void }) {
  const look = useMapLook();
  // Built once, with the look it opens in: MapCanvas restyles it when that changes.
  const openingLook = useRef(look);
  const mapGraph = useMemo(() => buildMapGraph(index.graph, openingLook.current), [index]);
  const timeline = useMemo(() => timelineLayout(index.graph), [index]);
  const geography = useMemo(() => geographyLayout(index.graph.thinkers), [index]);
  const birthYears = useMemo(
    () => new Map(index.graph.thinkers.map((thinker) => [thinker.id, estimatedBirthYear(thinker)])),
    [index],
  );
  const conceptTimeline = useMemo(
    () =>
      conceptBand(
        index.graph.concepts.flatMap((concept) => {
          const links = index.graph.conceptLinks.filter((link) => link.concept === concept.id);
          const year = conceptYear(links, (id) => birthYears.get(id));
          return year === undefined ? [] : [{ id: concept.id, name: concept.name, year }];
        }),
      ),
    [index, birthYears],
  );
  const details = useDetails();
  const { selection, select, view, setView } = useMapLocation(index.graph);
  useEffect(() => {
    document.title = pageTitle(index, selection);
  }, [index, selection]);
  useEffect(() => {
    if (selection && findEntry(index, selection.id)) recent.add(selection.id);
  }, [index, selection]);
  useEffect(() => {
    let offer: HTMLDialogElement | null = null;
    const offerLinked = () => {
      const linked = linkedFavorites(window.location.hash);
      if (linked.length === 0) return;
      offer?.close();
      offer = offerFavorites(index, linked, () =>
        setView((current) => ({ ...current, panel: 'favorites' })),
      );
    };
    offerLinked();
    window.addEventListener('hashchange', offerLinked);
    return () => {
      window.removeEventListener('hashchange', offerLinked);
      offer?.close();
    };
  }, [index, setView]);
  const selectedThinker = selection?.kind === 'thinker' ? selection.id : null;
  const selectedConcept = selection?.kind === 'concept' ? selection.id : null;

  const {
    layout,
    sizing,
    concepts,
    connectionsHidden,
    panel,
    filters,
    focusDepth,
    generations,
    year,
    pathEnds,
    compared,
    tour,
  } = view;
  const updateView = (changes: Partial<MapViewState>) =>
    setView((current) => ({ ...current, ...changes }));
  const [hiddenByZoom, setHiddenByZoom] = useState(0);

  const favorites = useFavorites();
  // An entry starred long ago may have left the data since.
  const favoriteIds = useMemo(
    () => favorites.ids.filter((id) => findEntry(index, id)),
    [favorites, index],
  );
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const alwaysShown = favorites.alwaysShown ? favoriteSet : NONE;
  const [wantsOnlyFavorites, setWantsOnlyFavorites] = useState(false);
  // Without a favorite thinker, the map would be empty.
  const showsOnlyFavorites = wantsOnlyFavorites && favoriteIds.some((id) => index.thinkers.has(id));

  const filtered = useMemo(() => {
    const passing = applyFilters(index.graph, filters);
    return showsOnlyFavorites ? onlyFavorites(passing, favoriteSet) : passing;
  }, [index, filters, showsOnlyFavorites, favoriteSet]);
  const shownThinker =
    selectedThinker && filtered.thinkers.has(selectedThinker) ? selectedThinker : null;
  // The lineage layout is of the selected thinker; with none, the network stands in.
  const shownLayout: LayoutMode = layout === 'lineage' && !shownThinker ? 'constellation' : layout;
  const lineageOf = shownLayout === 'lineage' ? shownThinker : null;
  // The geography layout can only show thinkers whose birthplace is known.
  const mappable = useMemo(
    () => (shownLayout === 'geography' ? placedOnly(filtered, geography.placed) : filtered),
    [shownLayout, filtered, geography],
  );
  const unplacedCount = filtered.thinkers.size - mappable.thinkers.size;
  const land = useLandPath(shownLayout === 'geography');
  const shownLineage = useMemo(
    () => (lineageOf ? lineage(mappable, lineageOf, generations) : null),
    [mappable, lineageOf, generations],
  );
  const lineagePositions = useMemo(
    () => shownLineage && lineageLayout(shownLineage, (id) => birthYears.get(id)),
    [shownLineage, birthYears],
  );
  const focusId =
    shownLayout !== 'lineage' &&
    focusDepth > 0 &&
    shownThinker &&
    mappable.thinkers.has(shownThinker)
      ? shownThinker
      : null;
  // Lineage and focus are worked out before the time slider applies, so the
  // camera and the lineage's rows stay put while thinkers appear.
  const arranged = useMemo(
    () => shownLineage ?? (focusId ? neighbourhood(mappable, focusId, focusDepth) : mappable),
    [shownLineage, mappable, focusId, focusDepth],
  );
  const visible = useMemo(
    () => (year === null ? arranged : bornBy(arranged, birthYears, year)),
    [arranged, birthYears, year],
  );
  // With the time slider open, the timeline looks at those born last by its year.
  const followedTimeline = useMemo(
    () =>
      year === null
        ? timeline
        : {
            ...timeline,
            openingIds: latestBorn(visible.thinkers, birthYears, TIMELINE_FOLLOW_COUNT),
          },
    [timeline, year, visible, birthYears],
  );
  // A selected concept is drawn with its thinkers even while the others are off.
  const conceptOverlay = useMemo((): ConceptOverlay | null => {
    if (!CONCEPT_LAYOUTS.has(shownLayout) || (!concepts && !selectedConcept)) return null;
    // The timeline places only the concepts it can date.
    const placeable =
      shownLayout === 'timeline'
        ? index.graph.conceptLinks.filter((link) => link.concept in conceptTimeline.positions)
        : index.graph.conceptLinks;
    const wanted = concepts ? null : new Set([selectedConcept as string]);
    return shownConcepts(placeable, visible.thinkers, wanted);
  }, [shownLayout, concepts, selectedConcept, index, conceptTimeline, visible]);
  const conceptsDrawn = conceptOverlay !== null && conceptOverlay.concepts.size > 0;
  const shownTimeline = useMemo(
    () =>
      conceptsDrawn && conceptTimeline.lane
        ? { ...followedTimeline, lanes: [conceptTimeline.lane, ...followedTimeline.lanes] }
        : followedTimeline,
    [conceptsDrawn, conceptTimeline, followedTimeline],
  );
  const timelinePositions = useMemo(
    () => ({ ...timeline.positions, ...conceptTimeline.positions }),
    [timeline, conceptTimeline],
  );
  const places = useMemo(
    () => (shownLayout === 'geography' ? shownPlaces(geography.places, visible.thinkers) : null),
    [shownLayout, geography, visible],
  );
  const sizes = useMemo(
    () =>
      withProminentFavorites(
        sizing === 'influence' ? influenceSizes(visible.thinkers, visible.edges) : null,
        [...alwaysShown].flatMap((id) => index.thinkers.get(id) ?? []),
      ),
    [sizing, visible, alwaysShown, index],
  );
  const path = useMemo(() => {
    if (panel !== 'path' || !pathEnds.fromId || !pathEnds.toId) return undefined;
    return shortestPath(visible.edges, pathEnds.fromId, pathEnds.toId);
  }, [panel, pathEnds, visible]);
  // A comparison lights the thinkers the two have in common, as a path does its steps;
  // with none, it lights the shortest path, or the two would be lost in the crowd.
  const comparison = useMemo(() => {
    const { fromId, toId } = compared;
    if (panel !== 'compare' || !fromId || !toId) return undefined;
    const steps = comparisonSteps(visible.edges, fromId, toId);
    return steps.length > 0 ? steps : shortestPath(visible.edges, fromId, toId);
  }, [panel, compared, visible]);
  const traced = path ?? comparison;
  // Hidden connections still show the selection's, so a click shows whom a thinker is tied to.
  const connectedId = selectedThinker ?? selectedConcept;
  const connectionsCrowded = areConnectionsCrowded(shownLayout, visible.edges.length);
  const connectionsLeftOut = connectionsHidden || connectionsCrowded;
  const drawnVisible = useMemo(
    () => (connectionsLeftOut ? withoutConnections(visible, connectedId, traced ?? null) : visible),
    [connectionsLeftOut, visible, connectedId, traced],
  );
  const drawnConcepts = useMemo(
    () =>
      connectionsLeftOut && conceptOverlay
        ? conceptsWithoutConnections(conceptOverlay, connectedId)
        : conceptOverlay,
    [connectionsLeftOut, conceptOverlay, connectedId],
  );
  // A thinker the geography layout cannot place has nowhere for the camera to go.
  const framedThinker =
    shownLayout === 'geography' && selectedThinker && !geography.placed.has(selectedThinker)
      ? null
      : selectedThinker;
  // A selected concept is framed with the thinkers drawn linked to it.
  const framedConcept = useMemo(
    () =>
      selectedConcept && conceptOverlay?.concepts.has(selectedConcept)
        ? [
            selectedConcept,
            ...conceptOverlay.links
              .filter((link) => link.concept === selectedConcept)
              .map((link) => link.thinker),
          ]
        : null,
    [selectedConcept, conceptOverlay],
  );
  const frameIds = useMemo(() => {
    if (framedConcept && !traced?.length) return framedConcept;
    const targets = cameraTargets(traced, shownLineage || focusId ? arranged : null, framedThinker);
    // Favorites alone may be scattered far apart, or hidden under the panels.
    if (targets.length === 0 && showsOnlyFavorites) return [...mappable.thinkers].sort();
    return targets;
  }, [
    framedConcept,
    traced,
    shownLineage,
    focusId,
    arranged,
    framedThinker,
    showsOnlyFavorites,
    mappable,
  ]);

  const tours = useMemo(
    () => toursInOrder(index.graph.tours, (id) => birthYears.get(id)),
    [index, birthYears],
  );
  const activeTour = tour && index.graph.tours.find(({ id }) => id === tour.id);
  // A tour step is one history entry holding both the thinker and the step.
  const goTo = (move: TourMove) => select(move.selection, move.view);

  const selectNode = useCallback(
    (id: string | null) =>
      select(id ? { kind: index.concepts.has(id) ? 'concept' : 'thinker', id } : null),
    [select, index],
  );
  const closeDrawer = useCallback(() => select(null), [select]);
  const openPanel = (next: OpenPanel) => {
    if (next === 'path' && !pathEnds.fromId && selectedThinker) {
      updateView({ panel: next, pathEnds: { fromId: selectedThinker, toId: pathEnds.toId } });
    } else if (next === 'compare' && !compared.fromId && selectedThinker) {
      updateView({ panel: next, compared: { fromId: selectedThinker, toId: compared.toId } });
    } else updateView({ panel: next });
  };
  const [suggestPrefill, setSuggestPrefill] = useState<SuggestPrefill | null>(null);
  const suggestRelation = (thinker: string) => {
    setSuggestPrefill((current) => ({ thinker, at: (current?.at ?? 0) + 1 }));
    updateView({ panel: 'suggest' });
  };
  const compare = (next: PathEnds) => {
    const changed: MapViewState = { ...view, panel: 'compare', compared: next };
    // With both picked, the details make way for the two on the map.
    if (next.fromId && next.toId) select(null, changed);
    else setView(() => changed);
  };
  const mapRef = useRef<MapHandle>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const announcement = useDrawerFocus(drawerRef, selection && `${selection.kind}/${selection.id}`);
  const controlsRef = useRef<HTMLDivElement>(null);
  const legendRef = useRef<HTMLDetailsElement>(null);
  const timeBarRef = useRef<HTMLElement>(null);
  const obstacleRefs = useMemo(() => [drawerRef, controlsRef, legendRef, timeBarRef], []);
  const legendHeight = useLegendMaxHeight(controlsRef, legendRef);

  return (
    <main className="app">
      <a className="skip-link" href={INDEX_PAGE_PATH}>
        Read the map as text
      </a>
      {/* Always there, since screen readers only announce changes to a region they know. */}
      <p className="visually-hidden" role="status">
        {announcement}
      </p>
      <MapCanvas
        ref={mapRef}
        graph={mapGraph}
        look={look}
        // The lineage is lit as a whole, not just the selected thinker's neighbours.
        selectedId={lineageOf ? null : (selectedThinker ?? selectedConcept)}
        onSelect={selectNode}
        obstacleRefs={obstacleRefs}
        visible={drawnVisible}
        favorites={favoriteSet}
        alwaysShown={alwaysShown}
        concepts={drawnConcepts}
        path={traced ?? null}
        positions={
          shownLayout === 'timeline'
            ? timelinePositions
            : shownLayout === 'geography'
              ? geography.positions
              : (lineagePositions ?? index.graph.positions)
        }
        layoutScale={index.graph.layoutScale}
        sizes={sizes}
        frameIds={frameIds}
        timeline={shownLayout === 'timeline' ? shownTimeline : null}
        lineage={lineageOf !== null}
        year={year}
        geography={shownLayout === 'geography'}
        land={land}
        places={places}
        onHiddenByZoomChange={setHiddenByZoom}
        onDrawn={onDrawn}
      />
      <ErrorBoundary
        fallback={
          <div className="controls">
            <p role="alert">
              The menu broke, and can’t be shown. The map still works, and so does{' '}
              <a href={INDEX_PAGE_PATH}>the list of all thinkers</a>.
            </p>
          </div>
        }
      >
        <Controls
          ref={controlsRef}
          index={index}
          details={details}
          onSelect={select}
          layout={shownLayout}
          canShowLineage={selectedThinker !== null}
          lineageName={lineageOf ? (index.thinkers.get(lineageOf)?.name ?? lineageOf) : null}
          generations={generations}
          onGenerationsChange={(next) => updateView({ generations: next })}
          onLayoutChange={(next) => updateView({ layout: next })}
          sizing={sizing}
          onSizingChange={(next) => updateView({ sizing: next })}
          conceptsShown={concepts}
          onConceptsToggle={() => updateView({ concepts: !concepts })}
          conceptsLeftOut={concepts && !CONCEPT_LAYOUTS.has(shownLayout)}
          connectionsHidden={connectionsLeftOut}
          connectionsCrowded={connectionsCrowded}
          onConnectionsToggle={() => updateView({ connectionsHidden: !connectionsHidden })}
          timeShown={year !== null}
          onTimeToggle={() => updateView({ year: year === null ? timeline.yearRange.last : null })}
          panel={panel}
          onPanelChange={openPanel}
          selectedThinker={selectedThinker}
          suggestPrefill={suggestPrefill}
          filters={filters}
          onFiltersChange={(next) => updateView({ filters: next })}
          shownCount={visible.thinkers.size}
          focusDepth={focusDepth}
          onFocusDepthChange={(depth) => updateView({ focusDepth: depth })}
          canFocus={selectedThinker !== null}
          pathEnds={pathEnds}
          onPathEndsChange={(fromId, toId) => updateView({ pathEnds: { fromId, toId } })}
          path={path}
          compared={compared}
          onComparedChange={compare}
          narrowed={
            countActiveFilters(filters) > 0 ||
            showsOnlyFavorites ||
            focusId !== null ||
            lineageOf !== null ||
            unplacedCount > 0
          }
          hiddenByZoom={hiddenByZoom}
          unplacedCount={unplacedCount}
          favoriteIds={favoriteIds}
          onlyFavorites={showsOnlyFavorites}
          onOnlyFavoritesChange={setWantsOnlyFavorites}
          tours={tours}
          tour={tour}
          onTourStart={(next) => goTo(startTour(view, next))}
          onTourStep={(step) => activeTour && goTo(tourStep(view, activeTour, step))}
          onTourLeave={() => updateView({ tour: null })}
          onSaveImage={() => {
            const text = details.status === 'loaded' ? details.details : null;
            if (mapRef.current) offerMapPictures(index, mapRef.current, text);
          }}
          onRandom={() => {
            const id = randomThinker(mappable.thinkers, selectedThinker);
            if (id) select({ kind: 'thinker', id });
          }}
        />
      </ErrorBoundary>
      <Legend
        ref={legendRef}
        eras={index.graph.eras}
        sizing={sizing}
        concepts={conceptsDrawn}
        maxHeight={legendHeight}
      />
      {year !== null && (
        <TimeBar
          ref={timeBarRef}
          year={year}
          range={timeline.yearRange}
          onYearChange={(next) => updateView({ year: next })}
          onClose={() => updateView({ year: null })}
        />
      )}
      {selection && (
        <Drawer
          ref={drawerRef}
          index={index}
          selection={selection}
          details={details}
          onClose={closeDrawer}
          onSuggestRelation={suggestRelation}
          onCompare={(thinker) => compare({ fromId: thinker, toId: null })}
        />
      )}
    </main>
  );
}

/** Offers pictures of the map as it is when each is chosen. */
function offerMapPictures(index: GraphIndex, map: MapHandle, details: Details | null): void {
  const draw = async (area: MapArea) => {
    const { drawMap } = await import('./picture/mapPicture.ts');
    const look = mapLook(currentDisplay());
    const scene = map.scene(area);
    if (!scene) throw new Error('The map is not drawn yet');
    return drawMap(scene, look, {
      title: area === 'whole' ? `Philosomap: ${countOf(scene)}` : 'Philosomap',
      address: `${siteOrigin()}/${window.location.hash}`,
      eras: index.graph.eras,
      details,
    });
  };
  openPictureChoiceDialog('Save the map as an image', [
    {
      label: 'What is on screen',
      fileName: 'philosomap',
      description: 'The part of the map on screen, with a legend under it.',
      draw: () => draw('screen'),
    },
    {
      label: 'The whole map',
      fileName: 'philosomap-whole',
      description: 'All of the map that the filters leave, with a legend under it.',
      draw: () => draw('whole'),
    },
  ]);
}

function countOf({ nodes, edges }: MapScene): string {
  return `${nodes.length} thinkers and concepts, ${edges.length} connections`;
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
