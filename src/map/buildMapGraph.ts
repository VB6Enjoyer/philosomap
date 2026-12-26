/** Converts the compiled graph into the graphology graph that sigma draws. */
import { MultiGraph } from 'graphology';
import type {
  ConceptLink,
  ConceptRole,
  Graph,
  GraphEdge,
  MapThinker,
  RelationType,
} from '../data/schema.ts';
import type { MapLook } from './look.ts';
import { eraColorIn, type Palette } from './palettes.ts';
import { mapPortraitUrl } from './portrait.ts';
import { CONCEPT_NODE_SIZE, CONFIDENCE_STYLES, nodeSize } from './theme.ts';

export interface MapNodeAttributes {
  x: number;
  y: number;
  /** Drawn radius, which the canvas scales by layout. */
  size: number;
  /** Radius in the network layout, from the thinker's tier. */
  baseSize: number;
  name: string;
  /** What is written beside the node: the name, after a star for a favorite. */
  label: string;
  /**
   * 1 = canonical … 4 = minor; zoomed out, the network draws only the lower
   * tiers. Concepts are 0: drawn at every zoom, and named first.
   */
  tier: number;
  color: string;
  /** Portrait or initials; empty for a concept. */
  image: string;
  /** The thinker's portrait, if there is one, whether or not it is shown. */
  portrait: MapThinker['image'];
  /** Place in order of a thinker's first era, which colours them; null for a concept. */
  eraIndex: number | null;
  /** Thinkers are circles, concepts squares. */
  shape: 'circle' | 'square';
}

export interface MapEdgeAttributes {
  /** The relation between two thinkers, or a thinker's part in a concept. */
  relationType: RelationType | ConceptRole;
  color: string;
  size: number;
  head: 'arrow' | 'none';
  dashSize: number;
  gapSize: number;
}

export type MapGraph = MultiGraph<MapNodeAttributes, MapEdgeAttributes>;

/** What of the map's look is kept in its graph. */
export type GraphLook = Pick<MapLook, 'palette' | 'portraits'>;

const EDGE_SIZE = 2;

/**
 * Relations recorded on the learner's side are drawn the other way, so arrows
 * follow the flow of ideas: from teacher to student, from influence to influenced.
 */
const DRAWN_FROM_TARGET: ReadonlySet<RelationType> = new Set(['studied_under', 'influenced_by']);

/** Concepts are drawn at every zoom, and their names before any thinker's. */
const CONCEPT_TIER = 0;

/**
 * Builds one node per thinker and one edge per relation between two thinkers,
 * then one node per concept and one edge per link to it. Schools are not drawn,
 * so relations involving them are left out. The map hides concepts until asked.
 */
export function buildMapGraph(graph: Graph, look: GraphLook): MapGraph {
  const mapGraph: MapGraph = new MultiGraph({ type: 'mixed' });
  const eraIndex = new Map(graph.eras.map((era, index) => [era.id, index]));

  for (const thinker of graph.thinkers) {
    const position = graph.positions[thinker.id];
    if (!position) throw new Error(`graph.json has no position for thinker "${thinker.id}"`);
    const identity = {
      name: thinker.name,
      portrait: thinker.image,
      eraIndex: eraIndex.get(thinker.eras[0] ?? '') ?? 0,
    };
    mapGraph.addNode(thinker.id, {
      ...position,
      size: nodeSize(thinker.tier),
      baseSize: nodeSize(thinker.tier),
      tier: thinker.tier,
      label: thinker.name,
      ...identity,
      ...nodeColoring(identity, look),
      shape: 'circle',
    });
  }

  for (const concept of graph.concepts) {
    const position = graph.positions[concept.id];
    if (!position) continue;
    const identity = { name: concept.name, portrait: undefined, eraIndex: null };
    mapGraph.addNode(concept.id, {
      ...position,
      size: CONCEPT_NODE_SIZE,
      baseSize: CONCEPT_NODE_SIZE,
      tier: CONCEPT_TIER,
      label: concept.name,
      ...identity,
      ...nodeColoring(identity, look),
      shape: 'square',
    });
  }
  for (const link of graph.conceptLinks) {
    if (!mapGraph.hasNode(link.concept) || !mapGraph.hasNode(link.thinker)) continue;
    addConceptLink(mapGraph, link, look.palette);
  }

  for (const edge of graph.edges) {
    if (!mapGraph.hasNode(edge.source) || !mapGraph.hasNode(edge.target)) continue;
    addEdge(mapGraph, edge, look.palette);
  }
  return mapGraph;
}

/** Recolours a built graph and swaps its portraits for initials or back, leaving nodes where they are. */
export function restyleMapGraph(mapGraph: MapGraph, look: GraphLook): void {
  mapGraph.updateEachNodeAttributes(
    (_id, attributes) => ({ ...attributes, ...nodeColoring(attributes, look) }),
    { attributes: ['color', 'image'] },
  );
  // Concept roles that share a relation's name, such as `critiqued`, share its colour too.
  const colors = { ...look.palette.roles, ...look.palette.relations };
  mapGraph.updateEachEdgeAttributes(
    (_id, attributes) => ({ ...attributes, color: colors[attributes.relationType] }),
    { attributes: ['color'] },
  );
}

/** Gives the thinkers whose portrait at `imageUrl` cannot be shown their initials, for good. */
export function replaceBrokenPortrait(mapGraph: MapGraph, imageUrl: string): void {
  const broken = mapGraph.filterNodes((_id, { image }) => image === imageUrl);
  for (const id of broken) {
    mapGraph.updateNodeAttributes(id, (attributes) => ({
      ...attributes,
      // Without it, restyling the map leaves the initials in place too.
      portrait: undefined,
      image: mapPortraitUrl({ name: attributes.name }, attributes.color),
    }));
  }
}

const FAVORITE_MARK = '★ ';

/** Puts a star before the names of `favorites`, and takes it from the others. */
export function markFavorites(mapGraph: MapGraph, favorites: ReadonlySet<string>): void {
  mapGraph.forEachNode((id, { name, label }) => {
    const marked = favorites.has(id) ? FAVORITE_MARK + name : name;
    if (label !== marked) mapGraph.setNodeAttribute(id, 'label', marked);
  });
}

function nodeColoring(
  { name, portrait, eraIndex }: Pick<MapNodeAttributes, 'name' | 'portrait' | 'eraIndex'>,
  { palette, portraits }: GraphLook,
): Pick<MapNodeAttributes, 'color' | 'image'> {
  if (eraIndex === null) return { color: palette.concept, image: '' };
  const color = eraColorIn(palette, eraIndex);
  const image = portraits ? portrait : undefined;
  return { color, image: mapPortraitUrl({ name, image }, color) };
}

function addEdge(mapGraph: MapGraph, edge: GraphEdge, palette: Palette): void {
  const confidence = CONFIDENCE_STYLES[edge.confidence];
  const attributes: MapEdgeAttributes = {
    relationType: edge.type,
    color: palette.relations[edge.type],
    size: EDGE_SIZE,
    head: edge.symmetric ? 'none' : 'arrow',
    dashSize: confidence.dash,
    gapSize: confidence.gap,
  };
  if (edge.symmetric) {
    mapGraph.addUndirectedEdgeWithKey(edge.id, edge.source, edge.target, attributes);
    return;
  }
  const [from, to] = DRAWN_FROM_TARGET.has(edge.type)
    ? [edge.target, edge.source]
    : [edge.source, edge.target];
  mapGraph.addDirectedEdgeWithKey(edge.id, from, to, attributes);
}

/** A thinker's link to a concept: no direction, coloured by their part in it. */
function addConceptLink(mapGraph: MapGraph, link: ConceptLink, palette: Palette): void {
  const confidence = CONFIDENCE_STYLES[link.confidence];
  mapGraph.addUndirectedEdgeWithKey(link.id, link.thinker, link.concept, {
    relationType: link.role,
    color: palette.roles[link.role],
    size: EDGE_SIZE,
    head: 'none',
    dashSize: confidence.dash,
    gapSize: confidence.gap,
  });
}
