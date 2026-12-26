import { describe, expect, it } from 'vitest';
import { indexGraph } from '../data/graphIndex.ts';
import type { ConceptLink, Graph, GraphEdge, MapThinker } from '../data/schema.ts';
import { DEFAULT_DISPLAY } from '../display/current.ts';
import { buildMapGraph } from './buildMapGraph.ts';
import { mapLook } from './look.ts';
import { mapScene, matrixOf, wholeMapSight, type MapContents, type MapSight } from './mapScene.ts';

const LOOK = mapLook(DEFAULT_DISPLAY);

function thinker(id: string, tier: MapThinker['tier'] = 1): MapThinker {
  return {
    id,
    name: id,
    tier,
    eras: ['ancient'],
    schools: [],
    fields: [],
  } as unknown as MapThinker;
}

function edge(source: string, target: string, type: GraphEdge['type']): GraphEdge {
  return {
    ...{ id: `${source}:${type}:${target}`, source, target, type },
    symmetric: false,
    confidence: 'documented',
  };
}

function contents(): MapContents {
  const { graph } = indexGraph({
    eras: [{ id: 'ancient', name: 'Ancient' }],
    thinkers: [thinker('plato'), thinker('aristotle'), thinker('bion', 4)],
    schools: [],
    concepts: [],
    conceptLinks: [] as ConceptLink[],
    edges: [
      edge('aristotle', 'plato', 'studied_under'),
      edge('aristotle', 'plato', 'critiqued'),
      edge('bion', 'plato', 'critiqued'),
    ],
    tours: [],
    positions: { plato: { x: 0, y: 0 }, aristotle: { x: 1000, y: 500 }, bion: { x: 200, y: 400 } },
    layoutScale: 1,
  } as unknown as Graph);
  return {
    graph: buildMapGraph(graph, LOOK),
    look: LOOK,
    nodes: new Set(['plato', 'aristotle', 'bion']),
    edges: graph.edges,
    ...{ timeline: null, year: null, land: null, places: null },
  };
}

const WHOLE = { scale: 1, nodeScale: 1, minNamedRadius: 0, alwaysNamedTier: 0 };

describe('a picture of the whole map', () => {
  it('holds every node, with what is up on the map up in the picture', () => {
    const map = contents();
    const { nodes, width, height } = mapScene(map, wholeMapSight(map, WHOLE));
    for (const { x, y, radius } of nodes) {
      expect(x - radius).toBeGreaterThanOrEqual(0);
      expect(x + radius).toBeLessThanOrEqual(width);
      expect(y - radius).toBeGreaterThanOrEqual(0);
      expect(y + radius).toBeLessThanOrEqual(height);
    }
    const [plato, aristotle] = ['plato', 'aristotle'].map((id) => nodes.find((n) => n.id === id)!);
    expect(aristotle!.y).toBeLessThan(plato!.y);
    expect(aristotle!.x - plato!.x).toBe(1000);
  });

  it('is drawn smaller when it would be too large, its nodes less so than its distances', () => {
    const map = contents();
    const sight = wholeMapSight(map, { ...WHOLE, scale: 100 });
    expect(sight.width * sight.height).toBeLessThan(60_000_000);
    const attributes = map.graph.getNodeAttributes('plato');
    const spanShrink =
      (sight.project({ x: 1000, y: 0 }).x - sight.project({ x: 0, y: 0 }).x) / 100_000;
    expect(sight.radiusOf(attributes)).toBeCloseTo(attributes.size * Math.sqrt(spanShrink));
  });

  it('is empty, rather than failing, when the filters leave nothing', () => {
    const map = { ...contents(), nodes: new Set<string>(), edges: [] };
    const scene = mapScene(map, wholeMapSight(map, WHOLE));
    expect(scene.nodes).toEqual([]);
    expect(Number.isFinite(scene.width * scene.height)).toBe(true);
  });
});

describe('mapScene', () => {
  const sight: MapSight = {
    ...{ width: 100, height: 100 },
    project: (position) => position,
    radiusOf: () => 5,
    isShown: (id) => id !== 'bion',
    isNamed: () => true,
    lit: null,
  };

  it('leaves out nodes not shown, with their relations', () => {
    const { nodes, edges } = mapScene(contents(), sight);
    expect(nodes.map(({ id }) => id)).toEqual(['plato', 'aristotle']);
    expect(edges).toHaveLength(2);
  });

  it('draws relations as arrows from teacher to student and from critic to criticized', () => {
    const [taught, critiqued] = mapScene(contents(), sight).edges;
    expect(taught).toMatchObject({ from: { id: 'plato' }, to: { id: 'aristotle' }, head: 'arrow' });
    expect(critiqued).toMatchObject({ from: { id: 'aristotle' }, to: { id: 'plato' } });
  });

  it('bends several relations between the same two apart, and none of the others', () => {
    const all = { ...sight, isShown: () => true };
    const [taught, critiqued, single] = mapScene(contents(), all).edges;
    // They run opposite ways, so the same bend puts them on either side.
    expect(taught!.bend).toBe(critiqued!.bend);
    expect(taught!.bend).not.toBe(0);
    expect(single!.bend).toBe(0);
  });

  it('dims what is not lit up', () => {
    const lit = { node: (id: string) => id === 'plato', edge: () => false };
    const { nodes, edges } = mapScene(contents(), { ...sight, lit });
    expect(nodes.map(({ isDimmed }) => isDimmed)).toEqual([false, true]);
    expect(edges.every(({ isDimmed }) => isDimmed)).toBe(true);
  });
});

describe('matrixOf', () => {
  it('gives the transform that a projection makes', () => {
    expect(matrixOf(({ x, y }) => ({ x: 2 * x + 5, y: 7 - 3 * y }))).toEqual([2, 0, 0, -3, 5, 7]);
  });
});
