/**
 * The map view a link carries besides the selection: layout, sizing, concepts,
 * hidden connections, filters, focus depth, lineage generations, time slider year, path, comparison
 * and guided tour step, as a query after the route, e.g.
 * `#/thinker/plato?layout=timeline&focus=2&relation=critiqued`. Only what
 * differs from the default view is written, so plain links stay plain.
 */
import type { Graph } from './data/schema.ts';
import { FIELDS, ID_PATTERN, RELATION_TYPES, THINKER_KINDS } from './data/vocabulary.ts';
import {
  CERTAINTY_THRESHOLDS,
  NO_FILTERS,
  NOBEL_STANDINGS,
  type CertaintyThreshold,
  type Filters,
  type NobelStanding,
} from './explore/filters.ts';

export const LAYOUT_MODES = ['constellation', 'timeline', 'lineage', 'geography'] as const;
export type LayoutMode = (typeof LAYOUT_MODES)[number];
export type OpenPanel =
  'filters' | 'path' | 'compare' | 'tours' | 'favorites' | 'recent' | 'suggest' | null;

/** What a thinker's circle size shows: their tier, or how many thinkers shown they taught or influenced. */
export const NODE_SIZINGS = ['rank', 'influence'] as const;
export type NodeSizing = (typeof NODE_SIZINGS)[number];

/** Steps offered by focus mode; 0 turns it off. */
export const FOCUS_DEPTHS = [0, 1, 2, 3] as const;

/** Generations the lineage layout can show each way from the thinker. */
export const LINEAGE_GENERATIONS = [1, 2, 3] as const;

export interface PathEnds {
  fromId: string | null;
  toId: string | null;
}

/** Where a guided tour is: its ID and the step shown, counted from zero. */
export interface TourPosition {
  id: string;
  step: number;
}

export interface MapViewState {
  layout: LayoutMode;
  sizing: NodeSizing;
  /** Whether concepts are drawn among the thinkers. */
  concepts: boolean;
  /** Whether relations are left off the map, but for the selection's and a traced path's. */
  connectionsHidden: boolean;
  /** The open tool panel. Links carry it only as a path, a comparison or a tour, which open their panels. */
  panel: OpenPanel;
  filters: Filters;
  focusDepth: number;
  /** Generations the lineage layout shows each way. */
  generations: number;
  /** The time slider's year, negative before the common era; null when the slider is closed. */
  year: number | null;
  pathEnds: PathEnds;
  /** The two thinkers set side by side. */
  compared: PathEnds;
  /** The guided tour under way, or null when none is. */
  tour: TourPosition | null;
}

export const DEFAULT_VIEW: MapViewState = {
  layout: 'constellation',
  sizing: 'rank',
  concepts: false,
  connectionsHidden: false,
  panel: null,
  filters: NO_FILTERS,
  focusDepth: 0,
  generations: 2,
  year: null,
  pathEnds: { fromId: null, toId: null },
  compared: { fromId: null, toId: null },
  tour: null,
};

/** The filters written as lists, with the query parameter each is written under. */
const LIST_PARAMS = [
  ['eras', 'era'],
  ['schools', 'school'],
  ['fields', 'field'],
  ['kinds', 'kind'],
  ['nobel', 'nobel'],
  ['relationTypes', 'relation'],
] as const satisfies readonly (readonly [keyof Filters, string])[];

/** The panels about two thinkers; each writes them under its own name. */
const PAIR_PARAMS = [
  ['path', 'pathEnds'],
  ['compare', 'compared'],
] as const;

const LIST_SEPARATOR = ',';
/** The value of `concepts` in a link that shows them. */
const CONCEPTS_SHOWN = 'on';
/** The value of `connections` in a link that hides them. */
const CONNECTIONS_HIDDEN = 'off';

/** The query naming how `view` differs from the default view; empty when it does not. */
export function viewQuery(view: MapViewState): string {
  const params: [string, string][] = [];
  if (view.layout !== DEFAULT_VIEW.layout) params.push(['layout', view.layout]);
  if (view.sizing !== DEFAULT_VIEW.sizing) params.push(['size', view.sizing]);
  if (view.concepts) params.push(['concepts', CONCEPTS_SHOWN]);
  if (view.connectionsHidden) params.push(['connections', CONNECTIONS_HIDDEN]);
  if (view.focusDepth !== DEFAULT_VIEW.focusDepth) params.push(['focus', String(view.focusDepth)]);
  if (view.generations !== DEFAULT_VIEW.generations) params.push(['gen', String(view.generations)]);
  if (view.year !== null) params.push(['year', String(view.year)]);
  for (const [key, name] of LIST_PARAMS) {
    const values: ReadonlySet<string> = view.filters[key];
    if (values.size > 0) params.push([name, joinList([...values].sort())]);
  }
  if (view.filters.minimumCertainty !== NO_FILTERS.minimumCertainty) {
    params.push(['certainty', view.filters.minimumCertainty]);
  }
  for (const [panel, ends] of PAIR_PARAMS) {
    const { fromId, toId } = view[ends];
    if (view.panel === panel && fromId && toId) params.push([panel, joinList([fromId, toId])]);
  }
  // Steps count from one in links, as the tour panel numbers them.
  if (view.tour) params.push(['tour', view.tour.id], ['step', String(view.tour.step + 1)]);
  return params.map(([name, value]) => `${name}=${value}`).join('&');
}

/**
 * The view a link's query names, or null when it names none. Values that could
 * not come from the app (an unknown layout, a field outside the vocabulary, a
 * malformed ID) are dropped, leaving the default in their place.
 */
export function parseView(query: string): MapViewState | null {
  if (query === '') return null;
  const params = new URLSearchParams(query);
  const list = (name: string) => (params.get(name) ?? '').split(LIST_SEPARATOR).filter(Boolean);
  const pair = (name: string): PathEnds | null => {
    const [fromId, toId, ...others] = list(name).filter(isId);
    return fromId && toId && others.length === 0 ? { fromId, toId } : null;
  };
  const path = pair('path');
  const compared = pair('compare');
  const tour = linkedTour(params);
  return {
    layout: oneOf(LAYOUT_MODES, params.get('layout')) ?? DEFAULT_VIEW.layout,
    sizing: oneOf(NODE_SIZINGS, params.get('size')) ?? DEFAULT_VIEW.sizing,
    concepts: params.get('concepts') === CONCEPTS_SHOWN,
    connectionsHidden: params.get('connections') === CONNECTIONS_HIDDEN,
    panel: path ? 'path' : compared ? 'compare' : tour ? 'tours' : DEFAULT_VIEW.panel,
    focusDepth: oneOf(FOCUS_DEPTHS, Number(params.get('focus'))) ?? DEFAULT_VIEW.focusDepth,
    generations: oneOf(LINEAGE_GENERATIONS, Number(params.get('gen'))) ?? DEFAULT_VIEW.generations,
    year: wholeNumber(params.get('year')) ?? DEFAULT_VIEW.year,
    filters: {
      eras: new Set(list('era').filter(isId)),
      schools: new Set(list('school').filter(isId)),
      fields: new Set(list('field').flatMap((field) => oneOf(FIELDS, field) ?? [])),
      kinds: new Set(list('kind').flatMap((kind) => oneOf(THINKER_KINDS, kind) ?? [])),
      nobel: new Set(list('nobel').filter(isNobelStanding)),
      relationTypes: new Set(list('relation').flatMap((type) => oneOf(RELATION_TYPES, type) ?? [])),
      minimumCertainty: certaintyThreshold(params.get('certainty')) ?? NO_FILTERS.minimumCertainty,
    },
    pathEnds: path ?? DEFAULT_VIEW.pathEnds,
    compared: compared ?? DEFAULT_VIEW.compared,
    tour,
  };
}

/** The tour a link names, at its first step unless it names a later one. */
function linkedTour(params: URLSearchParams): TourPosition | null {
  const id = params.get('tour');
  if (id === null || !isId(id)) return null;
  const step = wholeNumber(params.get('step')) ?? 1;
  return { id, step: Math.max(step, 1) - 1 };
}

/**
 * `view` without the eras, schools, pairs of thinkers and tour the dataset lacks, so an
 * old link to a renamed entry shows the map rather than an empty one. A step
 * past the end of a tour that has since been shortened becomes its last step.
 */
export function keepKnownView(view: MapViewState, graph: Graph): MapViewState {
  const eras = new Set(graph.eras.map(({ id }) => id));
  const schools = new Set(graph.schools.map(({ id }) => id));
  const thinkers = new Set(graph.thinkers.map(({ id }) => id));
  const lostPair = PAIR_PARAMS.find(
    ([panel, ends]) => view.panel === panel && namesUnknown(view[ends], thinkers),
  );
  return {
    ...view,
    filters: {
      ...view.filters,
      eras: new Set([...view.filters.eras].filter((id) => eras.has(id))),
      schools: new Set([...view.filters.schools].filter((id) => schools.has(id))),
    },
    ...(lostPair && { panel: DEFAULT_VIEW.panel, [lostPair[1]]: DEFAULT_VIEW[lostPair[1]] }),
    tour: knownTour(view.tour, graph),
  };
}

/** Whether any thinker is named, but not two that are on the map. */
function namesUnknown({ fromId, toId }: PathEnds, thinkers: ReadonlySet<string>): boolean {
  const named = [fromId, toId].filter((id) => id !== null);
  return named.length > 0 && (named.length < 2 || named.some((id) => !thinkers.has(id)));
}

function knownTour(position: TourPosition | null, graph: Graph): TourPosition | null {
  const tour = position && graph.tours.find(({ id }) => id === position.id);
  if (!position || !tour) return null;
  return { id: position.id, step: Math.min(position.step, tour.steps.length - 1) };
}

function joinList(values: readonly string[]): string {
  return values.map(encodeURIComponent).join(LIST_SEPARATOR);
}

function wholeNumber(value: string | null): number | undefined {
  if (value === null || value.trim() === '') return undefined;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : undefined;
}

function isId(value: string): boolean {
  return ID_PATTERN.test(value);
}

function oneOf<T>(allowed: readonly T[], value: unknown): T | undefined {
  return allowed.find((item) => item === value);
}

function isNobelStanding(value: string): value is NobelStanding {
  return Object.hasOwn(NOBEL_STANDINGS, value);
}

function certaintyThreshold(value: string | null): CertaintyThreshold | undefined {
  return value !== null && Object.hasOwn(CERTAINTY_THRESHOLDS, value)
    ? (value as CertaintyThreshold)
    : undefined;
}
