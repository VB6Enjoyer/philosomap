import { describe, expect, it } from 'vitest';
import type { Graph, GraphEdge } from '../data/schema.ts';
import { compileGraph } from '../data/compile.ts';
import { makeDataset, makeRelation, makeSchool, makeThinker } from '../data/testing/factories.ts';
import { buildMapGraph } from './buildMapGraph.ts';
import { CONFIDENCE_STYLES } from './theme.ts';

function compiled(): Graph {
  return compileGraph(
    makeDataset({
      thinkers: [
        makeThinker('socrates', { tier: 1 }),
        makeThinker('plato', {
          tier: 1,
          schools: ['academy'],
          relations: [
            makeRelation('studied_under', 'socrates'),
            makeRelation('critiqued', 'protagoras', { confidence: 'contested' }),
          ],
        }),
        makeThinker('protagoras', { tier: 3 }),
        makeThinker('aristotle', {
          relations: [makeRelation('collaborated', 'plato'), makeRelation('critiqued', 'academy')],
        }),
      ],
      schools: [makeSchool('academy')],
    }),
  );
}

function edgeEnds(id: GraphEdge['id']) {
  const mapGraph = buildMapGraph(compiled());
  return {
    source: mapGraph.source(id),
    target: mapGraph.target(id),
    directed: mapGraph.isDirected(id),
  };
}

describe('buildMapGraph', () => {
  it('adds one node per thinker, sized by tier, at its compiled position', () => {
    const graph = compiled();
    const mapGraph = buildMapGraph(graph);

    expect(mapGraph.order).toBe(4);
    expect(mapGraph.getNodeAttributes('plato')).toMatchObject({
      ...graph.positions.plato,
      label: 'plato',
    });
    expect(mapGraph.getNodeAttribute('plato', 'size')).toBeGreaterThan(
      mapGraph.getNodeAttribute('protagoras', 'size'),
    );
  });

  it("records each thinker's tier, which decides when the map draws it", () => {
    const mapGraph = buildMapGraph(compiled());
    expect(mapGraph.getNodeAttribute('protagoras', 'tier')).toBe(3);
  });

  it('leaves out relations that involve a school', () => {
    expect(buildMapGraph(compiled()).size).toBe(3);
  });

  it('draws teaching from teacher to student', () => {
    expect(edgeEnds('plato:studied_under:socrates')).toEqual({
      source: 'socrates',
      target: 'plato',
      directed: true,
    });
  });

  it('draws critique from critic to criticized', () => {
    expect(edgeEnds('plato:critiqued:protagoras')).toMatchObject({
      source: 'plato',
      target: 'protagoras',
    });
  });

  it('draws symmetric relations without direction or arrowhead', () => {
    const mapGraph = buildMapGraph(compiled());
    const id = 'aristotle:collaborated:plato';

    expect(mapGraph.isDirected(id)).toBe(false);
    expect(mapGraph.getEdgeAttribute(id, 'head')).toBe('none');
  });

  it('gives documented and contested relations different line styles', () => {
    const mapGraph = buildMapGraph(compiled());
    const lineStyle = (id: string) => [
      mapGraph.getEdgeAttribute(id, 'dashSize'),
      mapGraph.getEdgeAttribute(id, 'gapSize'),
    ];

    expect(lineStyle('plato:studied_under:socrates')).toEqual([
      CONFIDENCE_STYLES.documented.dash,
      CONFIDENCE_STYLES.documented.gap,
    ]);
    expect(lineStyle('plato:critiqued:protagoras')).toEqual([
      CONFIDENCE_STYLES.contested.dash,
      CONFIDENCE_STYLES.contested.gap,
    ]);
  });

  it('fails clearly when a thinker has no position', () => {
    const graph = compiled();
    delete graph.positions.plato;

    expect(() => buildMapGraph(graph)).toThrow('no position for thinker "plato"');
  });
});
