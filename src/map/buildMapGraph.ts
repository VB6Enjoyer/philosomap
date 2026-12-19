/** Converts the compiled graph into the graphology graph that sigma draws. */
import { MultiGraph } from 'graphology';
import type { ConceptLink, ConceptRole, Graph, GraphEdge, RelationType } from '../data/schema.ts';
import { mapPortraitUrl } from './portrait.ts';
import {
  CONCEPT_COLOR,
  CONCEPT_NODE_SIZE,
  CONCEPT_ROLE_STYLES,
  CONFIDENCE_STYLES,
  RELATION_STYLES,
  eraColor,
  nodeSize,
} from './theme.ts';

export interface MapNodeAttributes {
  x: number;
  y: number;
  /** Drawn radius, which the canvas scales by layout. */
  size: number;
  /** Radius in the network layout, from the thinker's tier. */
  baseSize: number;
  label: string;
  /**
   * 1 = canonical … 4 = minor; zoomed out, the network draws only the lower
   * tiers. Concepts are 0: drawn at every zoom, and named first.
   */
  tier: number;
  color: string;
  /** Portrait or initials; empty for a concept. */
  image: string;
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
export function buildMapGraph(graph: Graph): MapGraph {
  const mapGraph: MapGraph = new MultiGraph({ type: 'mixed' });
  const eraIndex = new Map(graph.eras.map((era, index) => [era.id, index]));

  for (const thinker of graph.thinkers) {
    const position = graph.positions[thinker.id];
    if (!position) throw new Error(`graph.json has no position for thinker "${thinker.id}"`);
    const color = eraColor(eraIndex.get(thinker.eras[0] ?? '') ?? 0);
    mapGraph.addNode(thinker.id, {
      ...position,
      size: nodeSize(thinker.tier),
      baseSize: nodeSize(thinker.tier),
      label: thinker.name,
      tier: thinker.tier,
      color,
      image: mapPortraitUrl(thinker, color),
      shape: 'circle',
    });
  }

  for (const concept of graph.concepts) {
    const position = graph.positions[concept.id];
    if (!position) continue;
    mapGraph.addNode(concept.id, {
      ...position,
      size: CONCEPT_NODE_SIZE,
      baseSize: CONCEPT_NODE_SIZE,
      label: concept.name,
      tier: CONCEPT_TIER,
      color: CONCEPT_COLOR,
      image: '',
      shape: 'square',
    });
  }
  for (const link of graph.conceptLinks) {
    if (!mapGraph.hasNode(link.concept) || !mapGraph.hasNode(link.thinker)) continue;
    addConceptLink(mapGraph, link);
  }

  for (const edge of graph.edges) {
    if (!mapGraph.hasNode(edge.source) || !mapGraph.hasNode(edge.target)) continue;
    addEdge(mapGraph, edge);
  }
  return mapGraph;
}

function addEdge(mapGraph: MapGraph, edge: GraphEdge): void {
  const confidence = CONFIDENCE_STYLES[edge.confidence];
  const attributes: MapEdgeAttributes = {
    relationType: edge.type,
    color: RELATION_STYLES[edge.type].color,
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
function addConceptLink(mapGraph: MapGraph, link: ConceptLink): void {
  const confidence = CONFIDENCE_STYLES[link.confidence];
  mapGraph.addUndirectedEdgeWithKey(link.id, link.thinker, link.concept, {
    relationType: link.role,
    color: CONCEPT_ROLE_STYLES[link.role].color,
    size: EDGE_SIZE,
    head: 'none',
    dashSize: confidence.dash,
    gapSize: confidence.gap,
  });
}
