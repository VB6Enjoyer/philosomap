/**
 * Guided tours: each step opens one thinker in the drawer, which moves the
 * camera to them, while the tour panel narrates. The tour and step live in the
 * view, so they go in the link and Back steps back through the tour.
 */
import type { Tour } from '../data/schema.ts';
import type { Selection } from '../route.ts';
import { DEFAULT_VIEW, type MapViewState } from '../view.ts';
import { NO_FILTERS } from './filters.ts';

/** What the map shows at a step of a tour. */
export interface TourMove {
  selection: Selection;
  view: MapViewState;
}

/** The thinker the tour's current step opens, or null with no tour under way. */
export function tourStepThinker(view: MapViewState, tours: readonly Tour[]): string | null {
  const position = view.tour;
  if (!position) return null;
  const tour = tours.find(({ id }) => id === position.id);
  return tour?.steps[position.step]?.thinker ?? null;
}

/** Opens step `step` (counted from zero) of `tour`, keeping the rest of `view`. */
export function tourStep(view: MapViewState, tour: Tour, step: number): TourMove {
  const thinker = tour.steps[step]?.thinker;
  if (thinker === undefined) throw new RangeError(`tour "${tour.id}" has no step ${step}`);
  return {
    selection: { kind: 'thinker', id: thinker },
    view: { ...view, tour: { id: tour.id, step } },
  };
}

/**
 * Opens the first step of `tour`. Filters, focus and the time slider are reset
 * so that no step lands on a hidden thinker; the layout and sizing are kept.
 */
export function startTour(view: MapViewState, tour: Tour): TourMove {
  const showingEveryone: MapViewState = {
    ...view,
    panel: 'tours',
    filters: NO_FILTERS,
    focusDepth: DEFAULT_VIEW.focusDepth,
    year: DEFAULT_VIEW.year,
  };
  return tourStep(showingEveryone, tour, 0);
}

/**
 * `view` without its tour unless `selection` is the thinker the tour's step
 * opens: opening anything else leaves the tour, and Back returns to it. The
 * tours panel stays open on the list of tours.
 */
export function leaveTourUnlessOn(
  view: MapViewState,
  selection: Selection | null,
  tours: readonly Tour[],
): MapViewState {
  if (!view.tour) return view;
  const onStep = selection?.kind === 'thinker' && selection.id === tourStepThinker(view, tours);
  return onStep ? view : { ...view, tour: null };
}

/**
 * Tours in the order their first thinker was born, so the list reads as a
 * history; tours starting with a thinker of unknown date come last, by title.
 */
export function toursInOrder(
  tours: readonly Tour[],
  birthYear: (thinkerId: string) => number | undefined,
): Tour[] {
  const startYear = (tour: Tour) => birthYear(tour.steps[0]!.thinker) ?? Infinity;
  return [...tours].sort(
    (left, right) =>
      startYear(left) - startYear(right) || left.title.localeCompare(right.title, 'en'),
  );
}
