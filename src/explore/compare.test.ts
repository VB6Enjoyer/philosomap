import { describe, expect, it } from 'vitest';
import { compileGraph } from '../data/compile.ts';
import { makeConcept, makeDataset, makeRelation, makeThinker } from '../data/testing/factories.ts';
import { compareThinkers, comparisonSteps } from './compare.ts';

const { edges, conceptLinks } = compileGraph(
  makeDataset({
    thinkers: [
      makeThinker('hegel'),
      makeThinker('kant'),
      makeThinker('schelling'),
      makeThinker('marx', {
        relations: [
          makeRelation('influenced_by', 'hegel'),
          makeRelation('influenced_by', 'kant'),
          makeRelation('critiqued', 'schopenhauer'),
        ],
      }),
      makeThinker('schopenhauer', {
        relations: [
          makeRelation('critiqued', 'hegel'),
          makeRelation('studied_under', 'kant'),
          makeRelation('critiqued', 'kant'),
        ],
      }),
      makeThinker('nietzsche', {
        relations: [
          makeRelation('influenced_by', 'schopenhauer'),
          makeRelation('influenced_by', 'marx'),
        ],
      }),
    ],
    concepts: [makeConcept('freedom', ['marx', 'schopenhauer']), makeConcept('labour', ['marx'])],
  }),
);
const byId = (left: string, right: string) => left.localeCompare(right);
const comparison = compareThinkers(edges, conceptLinks, 'marx', 'schopenhauer', byId);

describe('compareThinkers', () => {
  it('finds whom both learned from, whichever way they did, and whom both influenced', () => {
    expect(comparison.shared).toEqual([
      { label: 'Both learned from', ids: ['kant'] },
      { label: 'Both taught or influenced', ids: ['nietzsche'] },
    ]);
  });

  it('finds whom one learned from and the other only criticized', () => {
    expect(comparison.divided).toEqual([{ id: 'hegel', learner: 'marx', critic: 'schopenhauer' }]);
  });

  it('lists the relations between the two, read from the first', () => {
    expect(comparison.between).toEqual([
      {
        from: 'marx',
        to: 'schopenhauer',
        edge: expect.objectContaining({ type: 'critiqued', source: 'marx' }),
      },
    ]);
  });

  it('lists the concepts both had a part in', () => {
    expect(comparison.concepts).toEqual([{ id: 'freedom', roles: ['developed', 'developed'] }]);
  });

  it('comes out empty for two with nothing in common', () => {
    expect(compareThinkers(edges, conceptLinks, 'schelling', 'marx', byId)).toEqual({
      between: [],
      shared: [],
      divided: [],
      concepts: [],
    });
  });
});

describe('comparisonSteps', () => {
  it('leads from the first thinker through everyone in common to the second', () => {
    const steps = comparisonSteps(edges, 'marx', 'schopenhauer');
    expect(new Set(steps.map(({ from, to }) => `${from} → ${to}`))).toEqual(
      new Set([
        'marx → schopenhauer',
        'marx → hegel',
        'marx → kant',
        'marx → nietzsche',
        'hegel → schopenhauer',
        'kant → schopenhauer',
        'nietzsche → schopenhauer',
      ]),
    );
  });

  it('uses only the relations it is given', () => {
    const shown = edges.filter(({ type }) => type === 'critiqued');
    expect(comparisonSteps(shown, 'marx', 'schopenhauer')).toHaveLength(1);
  });
});
