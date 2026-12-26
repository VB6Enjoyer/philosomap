/** The map as plain shapes in pixels, for a picture of it to be drawn (src/picture/mapPicture.ts). */
import type { Position } from '../data/schema.ts';
import type { MapEdgeAttributes, MapGraph, MapNodeAttributes } from './buildMapGraph.ts';
import type { Place } from './geography.ts';
import type { MapLook } from './look.ts';
import { chooseNodeLabels, discBox, labelBox } from './nodeLabels.ts';
import {
  laneLabelBox,
  placeMarks,
  timelineMarks,
  type PlaceMark,
  type Projection,
  type TimelineMarks,
} from './overlays.ts';
import { yearToX, type TimelineLayout } from './timeline.ts';

/** The part of the map a picture shows. */
export type MapArea = 'screen' | 'whole';

export interface SceneNode extends Position {
  id: string;
  name: string;
  /** What is written beside it: the name, after a star for a favorite. */
  label: string;
  tier: number;
  radius: number;
  color: string;
  shape: 'circle' | 'square';
  portrait: MapNodeAttributes['portrait'];
  /** Whether its name is written. */
  isNamed: boolean;
  isDimmed: boolean;
}

export interface SceneEdge extends Pick<
  MapEdgeAttributes,
  'color' | 'size' | 'head' | 'dashSize' | 'gapSize'
> {
  from: Position;
  to: Position;
  /** Radius of the node it ends at, where its arrow stops. */
  toRadius: number;
  /** How far its middle is off the straight line, as a share of its length; not 0 where two nodes share several. */
  bend: number;
  isLit: boolean;
  isDimmed: boolean;
}

export interface MapScene {
  width: number;
  height: number;
  nodes: SceneNode[];
  edges: SceneEdge[];
  timeline: (TimelineMarks & { yearX: number | null }) | null;
  /** The land's outline, with the transform from map units to pixels. */
  land: { path: string; matrix: [number, number, number, number, number, number] } | null;
  places: PlaceMark[];
}

/** What the map draws, whatever part of it is in view. */
export interface MapContents {
  graph: MapGraph;
  look: MapLook;
  nodes: ReadonlySet<string>;
  edges: readonly { id: string }[];
  timeline: TimelineLayout | null;
  /** The time slider's year. */
  year: number | null;
  land: string | null;
  places: readonly Place[] | null;
}

/** How the map is seen: where its nodes are, how large, and which stand out. */
export interface MapSight {
  width: number;
  height: number;
  project: Projection;
  radiusOf: (attributes: MapNodeAttributes) => number;
  isShown: (id: string) => boolean;
  isNamed: (id: string) => boolean;
  /** The nodes and edges lit up, with all others dimmed; null when nothing is. */
  lit: { node: (id: string) => boolean; edge: (id: string) => boolean } | null;
}

export function mapScene(contents: MapContents, sight: MapSight): MapScene {
  const { graph, look, timeline, year, land, places } = contents;
  const { width, height, project, lit } = sight;
  const nodes = new Map<string, SceneNode>();
  for (const id of contents.nodes) {
    if (!sight.isShown(id)) continue;
    const attributes = graph.getNodeAttributes(id);
    const { name, label, tier, color, shape, portrait } = attributes;
    nodes.set(id, {
      ...project(attributes),
      ...{ id, name, label, tier, color, shape, portrait },
      radius: sight.radiusOf(attributes),
      isNamed: sight.isNamed(id),
      isDimmed: lit !== null && !lit.node(id),
    });
  }
  return {
    width,
    height,
    nodes: [...nodes.values()],
    edges: sceneEdges(contents, sight, nodes),
    timeline: timeline && {
      ...timelineMarks(timeline, project, look),
      yearX: year === null ? null : project({ x: yearToX(year), y: 0 }).x,
    },
    land: land === null ? null : { path: land, matrix: matrixOf(project) },
    places: placeMarks(
      places ?? [],
      (id) => {
        const node = nodes.get(id);
        if (!node) return null;
        return { disc: discBox(node), name: node.isNamed ? labelBox(node, look.label) : null };
      },
      sight,
      look,
    ),
  };
}

function sceneEdges(
  { graph, edges }: MapContents,
  { lit }: MapSight,
  nodes: ReadonlyMap<string, SceneNode>,
): SceneEdge[] {
  const between = new Map<string, string[]>();
  for (const { id } of edges) {
    const pair = graph.extremities(id).sort().join(' ');
    const parallels = between.get(pair);
    if (parallels) parallels.push(id);
    else between.set(pair, [id]);
  }
  return edges.flatMap(({ id }) => {
    const [source, target] = graph.extremities(id);
    const [from, to] = [nodes.get(source), nodes.get(target)];
    if (!from || !to) return [];
    const parallels = between.get([source, target].sort().join(' ')) ?? [id];
    const offset = parallels.indexOf(id) - (parallels.length - 1) / 2;
    const { color, size, head, dashSize, gapSize } = graph.getEdgeAttributes(id);
    const isLit = lit !== null && lit.edge(id);
    return {
      ...{ from, to, color, size, head, dashSize, gapSize, isLit },
      toRadius: to.radius,
      // Seen from its start, an edge the other way round bends to the other side.
      bend: offset * PARALLEL_BEND * (source < target ? 1 : -1),
      isDimmed: lit !== null && !isLit,
    };
  });
}

/** How much further one of several relations between two thinkers bends than the next. */
const PARALLEL_BEND = 0.25;

/** Map units measured to find how the projection scales them; large, so rounding does not show. */
const TRANSFORM_SPAN = 10_000;

/** A projection, which never turns the map, as the six numbers of an SVG or canvas transform. */
export function matrixOf(project: Projection): [number, number, number, number, number, number] {
  // It is affine, so three points fix it.
  const origin = project({ x: 0, y: 0 });
  const east = project({ x: TRANSFORM_SPAN, y: 0 });
  const north = project({ x: 0, y: TRANSFORM_SPAN });
  return [
    (east.x - origin.x) / TRANSFORM_SPAN,
    (east.y - origin.y) / TRANSFORM_SPAN,
    (north.x - origin.x) / TRANSFORM_SPAN,
    (north.y - origin.y) / TRANSFORM_SPAN,
    origin.x,
    origin.y,
  ];
}

export interface WholeMapOptions {
  /** Pixels per map unit at which the layout has room for every node and name. */
  scale: number;
  /** How much larger than their attributes nodes are drawn at that scale. */
  nodeScale: number;
  /** Nodes drawn smaller than this have no name. */
  minNamedRadius: number;
  /** Nodes up to this tier are named even over others, which leave little room between them. */
  alwaysNamedTier: number;
}

/** The most pixels a picture of the whole map is laid out on; larger maps are drawn at a smaller scale. */
const MAX_AREA = 48_000_000;
const MARGIN = 40;
/** Room for names, which are written to the right of their nodes. */
const NAME_MARGIN = 170;

/** The whole map at once, with nothing dimmed or left out for being far away. */
export function wholeMapSight(
  { graph, nodes, look, timeline }: MapContents,
  { scale: wantedScale, nodeScale, minNamedRadius, alwaysNamedTier }: WholeMapOptions,
): MapSight {
  const points = [...nodes].map((id) => graph.getNodeAttributes(id));
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  const [left, right] = extentOf(xs);
  const [bottom, top] = extentOf(ys);
  const [spanX, spanY] = [right - left, top - bottom];
  const area = spanX * spanY * wantedScale ** 2;
  const shrink = Math.min(1, Math.sqrt(MAX_AREA / Math.max(area, 1)));
  const scale = wantedScale * shrink;
  // Distances shrink faster than nodes, as when zooming out on the map.
  const radiusOf = ({ size }: MapNodeAttributes) => size * nodeScale * Math.sqrt(shrink);

  const laneWidth = Math.max(
    0,
    ...(timeline?.lanes ?? []).map((lane) => {
      const anchor = { x: (lane.startX - left) * scale, y: 0 };
      return -laneLabelBox(lane.label, anchor, look).left;
    }),
  );
  const project: Projection = ({ x, y }) => ({
    x: MARGIN + laneWidth + (x - left) * scale,
    // Up on the map is a larger y, and a smaller one in a picture.
    y: MARGIN + (top - y) * scale,
  });
  const width = MARGIN + laneWidth + spanX * scale + NAME_MARGIN;
  const height = 2 * MARGIN + spanY * scale;
  const preferred = new Set(
    [...nodes].filter((id) => graph.getNodeAttribute(id, 'tier') <= alwaysNamedTier),
  );
  const named = chooseNodeLabels(
    [...nodes].map((id) => {
      const attributes = graph.getNodeAttributes(id);
      const { label, tier } = attributes;
      return { id, label, tier, ...project(attributes), radius: radiusOf(attributes) };
    }),
    { minRadius: minNamedRadius, preferred, viewport: { width, height }, font: look.label },
  );
  return {
    width,
    height,
    project,
    radiusOf,
    isShown: () => true,
    isNamed: (id) => named.has(id),
    lit: null,
  };
}

function extentOf(values: readonly number[]): [smallest: number, largest: number] {
  if (values.length === 0) return [0, 0];
  return [
    values.reduce((least, value) => Math.min(least, value)),
    values.reduce((most, value) => Math.max(most, value)),
  ];
}
