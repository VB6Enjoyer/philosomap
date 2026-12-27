import { describe, expect, it } from 'vitest';
import { compileDetails, compileGraph } from './compile.ts';
import {
  makeConcept,
  makeDataset,
  makeRelation,
  makeSchool,
  makeThinker,
  makeTour,
} from './testing/factories.ts';

describe('compileGraph', () => {
  it('turns each relation into an edge from the thinker that recorded it', () => {
    const relation = makeRelation('studied_under', 'socrates');
    const dataset = makeDataset({
      thinkers: [makeThinker('socrates'), makeThinker('plato', { relations: [relation] })],
    });

    expect(compileGraph(dataset).edges).toEqual([
      {
        id: 'plato:studied_under:socrates',
        source: 'plato',
        symmetric: false,
        type: 'studied_under',
        target: 'socrates',
        confidence: relation.confidence,
      },
    ]);
  });

  it('includes relations recorded on schools', () => {
    const dataset = makeDataset({
      schools: [
        makeSchool('stoicism', { relations: [makeRelation('debated', 'epicureanism')] }),
        makeSchool('epicureanism'),
      ],
    });

    expect(compileGraph(dataset).edges).toEqual([
      expect.objectContaining({ source: 'stoicism', target: 'epicureanism', symmetric: true }),
    ]);
  });

  it('gives a symmetric edge the same ID whichever side recorded it', () => {
    const recordedByMarx = makeDataset({
      thinkers: [
        makeThinker('marx', { relations: [makeRelation('collaborated', 'engels')] }),
        makeThinker('engels'),
      ],
    });
    const recordedByEngels = makeDataset({
      thinkers: [
        makeThinker('marx'),
        makeThinker('engels', { relations: [makeRelation('collaborated', 'marx')] }),
      ],
    });

    expect(compileGraph(recordedByMarx).edges[0]?.id).toBe(
      compileGraph(recordedByEngels).edges[0]?.id,
    );
  });

  it('leaves relations out of the node records', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('socrates'),
        makeThinker('plato', { relations: [makeRelation('studied_under', 'socrates')] }),
      ],
    });

    for (const thinker of compileGraph(dataset).thinkers) {
      expect(thinker).not.toHaveProperty('relations');
    }
  });

  it('gives a native name only when it differs from the name on the map', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('kant', { name: 'Immanuel Kant', native_name: 'Immanuel Kant' }),
        makeThinker('plato', { name: 'Plato', native_name: 'Πλάτων' }),
      ],
    });

    expect(compileGraph(dataset).thinkers.map((thinker) => thinker.native_name)).toEqual([
      undefined,
      'Πλάτων',
    ]);
  });

  it('leaves the text only the drawer shows out of the map data', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('socrates'),
        makeThinker('plato', {
          key_ideas: [{ title: 'Forms', text: 'Things copy unchanging Forms.' }],
          works: [{ title: 'Republic' }],
          relations: [makeRelation('studied_under', 'socrates')],
        }),
      ],
      schools: [makeSchool('academy')],
    });
    const graph = compileGraph(dataset);

    for (const thinker of graph.thinkers) {
      for (const field of ['summary', 'key_ideas', 'works'])
        expect(thinker).not.toHaveProperty(field);
    }
    expect(graph.schools[0]).not.toHaveProperty('summary');
    expect(graph.edges[0]).not.toHaveProperty('note');
    expect(graph.edges[0]).not.toHaveProperty('sources');
  });

  it('produces the same output whatever order the files were read in', () => {
    const socrates = makeThinker('socrates');
    const plato = makeThinker('plato', { relations: [makeRelation('studied_under', 'socrates')] });
    const aristotle = makeThinker('aristotle', {
      relations: [makeRelation('studied_under', 'plato')],
    });

    expect(compileGraph(makeDataset({ thinkers: [socrates, plato, aristotle] }))).toEqual(
      compileGraph(makeDataset({ thinkers: [aristotle, socrates, plato] })),
    );
  });

  it('leaves drafts and their relations off the map', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('zeno'),
        makeThinker('cleanthes', {
          status: 'draft',
          relations: [makeRelation('studied_under', 'zeno')],
        }),
      ],
    });
    const graph = compileGraph(dataset);

    expect(graph.thinkers.map((thinker) => thinker.id)).toEqual(['zeno']);
    expect(graph.edges).toEqual([]);
    expect(Object.keys(graph.positions)).toEqual(['zeno']);
  });
});

describe('portraits', () => {
  const image = {
    file: 'plato.jpg',
    source: 'https://commons.wikimedia.org/wiki/File:Plato.jpg',
    license: 'public-domain',
    credit: 'Silanion',
  } as const;
  const dataset = makeDataset({ thinkers: [makeThinker('plato', { image, wikidata: 'Q859' })] });

  it('gives the map only the file, and leaves out the Wikidata ID it does not use', () => {
    const [plato] = compileGraph(dataset).thinkers;

    expect(plato?.image).toEqual({ file: 'plato.jpg' });
    expect(plato).not.toHaveProperty('wikidata');
  });

  it('keeps who made it and under what terms with the text the drawer shows', () => {
    expect(compileDetails(dataset).thinkers.plato?.portrait).toEqual({
      source: image.source,
      license: image.license,
      credit: image.credit,
    });
  });
});

describe('compileDetails', () => {
  it("collects each thinker's summary, key ideas and works by ID", () => {
    const keyIdeas = [{ title: 'Forms', text: 'Things copy unchanging Forms.' }];
    const works = [{ title: 'Republic' }];
    const dataset = makeDataset({
      thinkers: [
        makeThinker('plato', { summary: 'Founded the Academy.', key_ideas: keyIdeas, works }),
      ],
    });

    expect(compileDetails(dataset).thinkers).toEqual({
      plato: { summary: 'Founded the Academy.', key_ideas: keyIdeas, works },
    });
  });

  it("collects each school's summary by ID", () => {
    const dataset = makeDataset({
      schools: [makeSchool('stoicism', { summary: 'Virtue suffices.' })],
    });

    expect(compileDetails(dataset).schools).toEqual({ stoicism: { summary: 'Virtue suffices.' } });
  });

  it("keys each relation's note and sources by the ID of its edge on the map", () => {
    const relation = makeRelation('studied_under', 'socrates', {
      note: 'Plato was among his followers.',
      sources: ['Apology 34a'],
    });
    const dataset = makeDataset({
      thinkers: [makeThinker('socrates'), makeThinker('plato', { relations: [relation] })],
    });
    const [edge] = compileGraph(dataset).edges;

    expect(compileDetails(dataset).edges).toEqual({
      [edge?.id ?? '']: { note: 'Plato was among his followers.', sources: ['Apology 34a'] },
    });
  });

  it('leaves out drafts and their relations', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('zeno'),
        makeThinker('cleanthes', {
          status: 'draft',
          relations: [makeRelation('studied_under', 'zeno')],
        }),
      ],
    });
    const details = compileDetails(dataset);

    expect(Object.keys(details.thinkers)).toEqual(['zeno']);
    expect(details.edges).toEqual({});
  });
});

describe('compileGraph tours', () => {
  it('carries the tours into the graph, sorted by ID', () => {
    const steps = [
      { thinker: 'socrates', text: 'Socrates.' },
      { thinker: 'plato', text: 'Plato.' },
    ];
    const dataset = makeDataset({
      thinkers: [makeThinker('socrates'), makeThinker('plato')],
      tours: [makeTour('socratics', { steps }), makeTour('academy', { steps })],
    });

    expect(compileGraph(dataset).tours.map((tour) => tour.id)).toEqual(['academy', 'socratics']);
  });
});

describe('compileGraph concepts', () => {
  const dataset = makeDataset({
    thinkers: [makeThinker('menger'), makeThinker('hayek')],
    concepts: [
      makeConcept('spontaneous-order', ['menger', 'hayek'], { fields: ['economics'] }),
      makeConcept('catallaxy', ['hayek']),
    ],
  });

  it('carries each concept without its summary or links, sorted by ID', () => {
    expect(compileGraph(dataset).concepts).toEqual([
      { id: 'catallaxy', name: 'catallaxy', alt_names: [], fields: [] },
      { id: 'spontaneous-order', name: 'spontaneous-order', alt_names: [], fields: ['economics'] },
    ]);
  });

  it('gives every concept a map position among the thinkers', () => {
    const { positions } = compileGraph(dataset);

    expect(Object.keys(positions).sort()).toEqual([
      'catallaxy',
      'hayek',
      'menger',
      'spontaneous-order',
    ]);
  });

  it('lists each link apart from the relations, without its note and sources', () => {
    const { conceptLinks, edges } = compileGraph(dataset);

    expect(edges).toEqual([]);
    expect(conceptLinks).toEqual([
      {
        id: 'concept:catallaxy:hayek',
        concept: 'catallaxy',
        thinker: 'hayek',
        role: 'developed',
        confidence: 'documented',
      },
      expect.objectContaining({ id: 'concept:spontaneous-order:hayek' }),
      expect.objectContaining({ id: 'concept:spontaneous-order:menger' }),
    ]);
  });
});

describe('compileDetails concepts', () => {
  it("collects each concept's summary and each link's note and sources", () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('hayek')],
      concepts: [makeConcept('catallaxy', ['hayek'])],
    });

    const details = compileDetails(dataset);

    expect(details.concepts).toEqual({ catallaxy: { summary: 'Summary of catallaxy.' } });
    expect(details.conceptLinks).toEqual({
      'concept:catallaxy:hayek': { note: 'A note.', sources: ['A source'] },
    });
  });
});
