import { describe, expect, it } from 'vitest';
import type { Graph, GraphEdge } from '../data/schema.ts';
import { compileGraph } from '../data/compile.ts';
import {
  makeConcept,
  makeDataset,
  makeRelation,
  makeSchool,
  makeThinker,
} from '../data/testing/factories.ts';
import { DEFAULT_DISPLAY } from '../display/current.ts';
import {
  buildMapGraph,
  markFavorites,
  replaceBrokenPortrait,
  restyleMapGraph,
} from './buildMapGraph.ts';
import { mapLook } from './look.ts';
import { CONCEPT_ROLE_STYLES, CONFIDENCE_STYLES } from './theme.ts';

const LOOK = mapLook(DEFAULT_DISPLAY);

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
  const mapGraph = buildMapGraph(compiled(), LOOK);
  return {
    source: mapGraph.source(id),
    target: mapGraph.target(id),
    directed: mapGraph.isDirected(id),
  };
}

describe('buildMapGraph', () => {
  it('adds one node per thinker, sized by tier, at its compiled position', () => {
    const graph = compiled();
    const mapGraph = buildMapGraph(graph, LOOK);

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
    const mapGraph = buildMapGraph(compiled(), LOOK);
    expect(mapGraph.getNodeAttribute('protagoras', 'tier')).toBe(3);
  });

  it('leaves out relations that involve a school', () => {
    expect(buildMapGraph(compiled(), LOOK).size).toBe(3);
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
    const mapGraph = buildMapGraph(compiled(), LOOK);
    const id = 'aristotle:collaborated:plato';

    expect(mapGraph.isDirected(id)).toBe(false);
    expect(mapGraph.getEdgeAttribute(id, 'head')).toBe('none');
  });

  it('gives documented and contested relations different line styles', () => {
    const mapGraph = buildMapGraph(compiled(), LOOK);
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

  it('draws thinkers as circles', () => {
    expect(buildMapGraph(compiled(), LOOK).getNodeAttribute('plato', 'shape')).toBe('circle');
  });

  it('fails clearly when a thinker has no position', () => {
    const graph = compiled();
    delete graph.positions.plato;

    expect(() => buildMapGraph(graph, LOOK)).toThrow('no position for thinker "plato"');
  });
});

describe('buildMapGraph concepts', () => {
  function withConcepts(): Graph {
    return compileGraph(
      makeDataset({
        thinkers: [makeThinker('aristotle'), makeThinker('aquinas'), makeThinker('hume')],
        concepts: [
          makeConcept('natural-law', ['aristotle', 'aquinas'], { name: 'Natural law' }),
          makeConcept('custom', ['hume'], {
            thinkers: [
              {
                thinker: 'hume',
                role: 'critiqued',
                confidence: 'documented',
                note: 'A note.',
                sources: ['A source'],
              },
            ],
          }),
        ],
      }),
    );
  }

  it('draws each concept as a square at its compiled position, named', () => {
    const graph = withConcepts();
    const mapGraph = buildMapGraph(graph, LOOK);

    expect(mapGraph.getNodeAttributes('natural-law')).toMatchObject({
      ...graph.positions['natural-law'],
      label: 'Natural law',
      shape: 'square',
    });
  });

  it('draws concepts at every zoom, ahead of any tier of thinker', () => {
    expect(buildMapGraph(withConcepts(), LOOK).getNodeAttribute('natural-law', 'tier')).toBe(0);
  });

  it('links each concept to its thinkers without arrowheads, coloured by their part in it', () => {
    const mapGraph = buildMapGraph(withConcepts(), LOOK);

    expect(mapGraph.hasEdge('concept:natural-law:aquinas')).toBe(true);
    expect(mapGraph.isDirected('concept:natural-law:aquinas')).toBe(false);
    expect(mapGraph.getEdgeAttributes('concept:custom:hume')).toMatchObject({
      head: 'none',
      color: CONCEPT_ROLE_STYLES.critiqued.color,
    });
  });
});

describe('restyleMapGraph', () => {
  const portrait = {
    file: 'plato.jpg',
    source: 'https://commons.wikimedia.org/wiki/File:Plato.jpg',
    license: 'public-domain' as const,
    credit: 'Unknown sculptor',
  };

  function platoGraph() {
    const plato = makeThinker('plato', {
      image: portrait,
      relations: [makeRelation('studied_under', 'socrates')],
    });
    const thinkers = [makeThinker('socrates'), plato];
    return buildMapGraph(compileGraph(makeDataset({ thinkers })), LOOK);
  }

  it('swaps portraits for initials when images are turned off, and back', () => {
    const mapGraph = platoGraph();
    restyleMapGraph(mapGraph, mapLook({ ...DEFAULT_DISPLAY, images: 'off' }));
    expect(mapGraph.getNodeAttribute('plato', 'image')).toMatch(/^data:/);
    restyleMapGraph(mapGraph, LOOK);
    expect(mapGraph.getNodeAttribute('plato', 'image')).toContain(portrait.file);
  });

  it('recolours thinkers and relations, leaving thinkers where they are', () => {
    const mapGraph = platoGraph();
    mapGraph.setNodeAttribute('plato', 'x', 7);
    const look = mapLook({ ...DEFAULT_DISPLAY, theme: 'light', colors: 'red-green' });
    restyleMapGraph(mapGraph, look);
    expect(mapGraph.getNodeAttributes('plato')).toMatchObject({
      x: 7,
      color: look.palette.eras[0],
    });
    expect(mapGraph.getEdgeAttribute('plato:studied_under:socrates', 'color')).toBe(
      look.palette.relations.studied_under,
    );
  });
});

describe('replaceBrokenPortrait', () => {
  const withPortraits = () => {
    const graph = compiled();
    for (const thinker of graph.thinkers) thinker.image = { file: `${thinker.id}.jpg` };
    return buildMapGraph(graph, LOOK);
  };
  const image = (mapGraph: ReturnType<typeof buildMapGraph>, id: string) =>
    mapGraph.getNodeAttribute(id, 'image');

  it('gives initials to the thinker whose portrait is broken, and to no other', () => {
    const mapGraph = withPortraits();

    replaceBrokenPortrait(mapGraph, '/images/small/plato.jpg');

    expect(image(mapGraph, 'plato')).toMatch(/^data:image\/svg/);
    expect(image(mapGraph, 'socrates')).toBe('/images/small/socrates.jpg');
  });

  it('does not bring the broken portrait back when the map is restyled', () => {
    const mapGraph = withPortraits();

    replaceBrokenPortrait(mapGraph, '/images/small/plato.jpg');
    restyleMapGraph(mapGraph, LOOK);

    expect(image(mapGraph, 'plato')).toMatch(/^data:image\/svg/);
  });
});

describe('markFavorites', () => {
  const label = (mapGraph: ReturnType<typeof buildMapGraph>, id: string) =>
    mapGraph.getNodeAttribute(id, 'label');

  it('puts a star before the names of favorites and takes it away again', () => {
    const mapGraph = buildMapGraph(compiled(), LOOK);
    markFavorites(mapGraph, new Set(['plato']));
    expect([label(mapGraph, 'plato'), label(mapGraph, 'socrates')]).toEqual([
      '★ plato',
      'socrates',
    ]);
    markFavorites(mapGraph, new Set(['socrates']));
    expect([label(mapGraph, 'plato'), label(mapGraph, 'socrates')]).toEqual([
      'plato',
      '★ socrates',
    ]);
  });

  it('leaves the initials in the circle as they are', () => {
    const mapGraph = buildMapGraph(compiled(), LOOK);
    const initials = mapGraph.getNodeAttribute('plato', 'image');
    markFavorites(mapGraph, new Set(['plato']));
    restyleMapGraph(mapGraph, LOOK);
    expect(mapGraph.getNodeAttribute('plato', 'image')).toBe(initials);
  });
});
