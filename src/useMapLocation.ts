import { useCallback, useEffect, useRef, useState } from 'react';
import type { Graph } from './data/schema.ts';
import { leaveTourUnlessOn } from './explore/tours.ts';
import { parseLocation, toHash, type Selection } from './route.ts';
import { DEFAULT_VIEW, keepKnownView, viewQuery, type MapViewState } from './view.ts';

const ADDRESS_UPDATE_DELAY_MS = 250;

interface MapLocationState {
  selection: Selection | null;
  /**
   * Opens `selection` in the drawer as a new history entry, so back returns to
   * the last one. With `view`, sets that view in the same entry, as a tour step
   * does; without it, the view is kept, but opening a thinker other than the
   * tour's step leaves the tour.
   */
  select: (selection: Selection | null, view?: MapViewState) => void;
  view: MapViewState;
  /** Changes the view in place: the URL follows once it settles, but no history entry is added. */
  setView: (update: (view: MapViewState) => MapViewState) => void;
}

/**
 * The selection and the map view, kept in the URL hash so back/forward and
 * shared links work. A hash that names a view sets it; one that names only a
 * selection, like the links in the drawer, leaves the view as it is, except
 * that a tour ends unless the selection is its step's thinker.
 */
export function useMapLocation(graph: Graph): MapLocationState {
  const [selection, setSelection] = useState(() => parseLocation(window.location.hash).selection);
  const [view, setViewState] = useState(
    () => linkedView(window.location.hash, graph) ?? DEFAULT_VIEW,
  );
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => {
    const syncFromHash = () => {
      const { selection: linkedSelection } = parseLocation(window.location.hash);
      setSelection(linkedSelection);
      const next =
        linkedView(window.location.hash, graph) ??
        leaveTourUnlessOn(viewRef.current, linkedSelection, graph.tours);
      // Rebuilding an equal view would only redraw the map and move the camera.
      if (viewQuery(next) !== viewQuery(viewRef.current)) setViewState(next);
    };
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [graph]);

  useEffect(() => {
    // Waits for the view to settle: the time slider changes it many times a
    // second, and browsers refuse to rewrite the address that often.
    const timer = window.setTimeout(() => {
      const hash = toHash(selection, view);
      if (!sameHash(window.location.hash, hash)) {
        window.history.replaceState(window.history.state, '', hash);
      }
    }, ADDRESS_UPDATE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [selection, view]);

  const select = useCallback(
    (next: Selection | null, nextView?: MapViewState) => {
      const current = viewRef.current;
      // Closing the drawer keeps a tour going, so the map can be looked at around the step.
      const view = nextView ?? (next ? leaveTourUnlessOn(current, next, graph.tours) : current);
      window.location.hash = toHash(next, view);
    },
    [graph],
  );

  return { selection, select, view, setView: setViewState };
}

function linkedView(hash: string, graph: Graph): MapViewState | null {
  const view = parseLocation(hash).view;
  return view && keepKnownView(view, graph);
}

/** An empty hash and `#/` both mean the plain map; the bare address is left bare. */
function sameHash(current: string, wanted: string): boolean {
  return current === wanted || (current === '' && wanted === toHash(null));
}
