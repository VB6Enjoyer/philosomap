/** Converts the compiled graph into the graphology graph that sigma draws. */
import { MultiGraph } from 'graphology';
import type { Graph, GraphEdge, RelationType } from '../data/schema.ts';
import { portraitUrl } from './portrait.ts';
import { CONFIDENCE_STYLES, RELATION_STYLES, eraColor, nodeSize } from './theme.ts';

export interface MapNodeAttributes {
  x: number;
  y: number;
  /** Drawn radius, which the canvas scales by layout. */
  size: number;
  /** Radius in the network layout, from the thinker's tier. */
  baseSize: number;
  label: string;
  /** 1 = canonical … 4 = minor; zoomed out, the network draws only the lower tiers. */
  tier: number;
  color: string;
  image: string;
}

export interface MapEdgeAttributes {
  relationType: RelationType;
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

/**
 * Builds one node per thinker and one edge per relation between two thinkers.
 * Schools are not drawn, so relations involving them are left out.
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
      image: portraitUrl(thinker, color),
    });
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
