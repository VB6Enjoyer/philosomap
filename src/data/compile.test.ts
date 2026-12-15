import { describe, expect, it } from 'vitest';
import { compileGraph } from './compile.ts';
import { makeDataset, makeRelation, makeSchool, makeThinker } from './testing/factories.ts';

describe('compileGraph', () => {
  it('turns each relation into an edge from the thinker that recorded it', () => {
    const relation = makeRelation('studied_under', 'socrates');
    const dataset = makeDataset({
      thinkers: [makeThinker('socrates'), makeThinker('plato', { relations: [relation] })],
    });

    expect(compileGraph(dataset).edges).toEqual([
      { id: 'plato:studied_under:socrates', source: 'plato', symmetric: false, ...relation },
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
