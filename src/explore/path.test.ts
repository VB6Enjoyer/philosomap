import { describe, expect, it } from 'vitest';
import { compileGraph } from '../data/compile.ts';
import { makeDataset, makeRelation, makeThinker } from '../data/testing/factories.ts';
import { describeStep, shortestPath, type PathStep } from './path.ts';

const { edges } = compileGraph(
  makeDataset({
    thinkers: [
      makeThinker('thales'),
      makeThinker('anaximander', { relations: [makeRelation('studied_under', 'thales')] }),
      makeThinker('anaximenes', { relations: [makeRelation('studied_under', 'anaximander')] }),
      makeThinker('heraclitus'),
      makeThinker('plato', {
        relations: [
          makeRelation('influenced_by', 'heraclitus'),
          makeRelation('critiqued', 'anaximenes', { confidence: 'contested' }),
        ],
      }),
      makeThinker('aristotle', {
        relations: [
          makeRelation('critiqued', 'plato', { confidence: 'traditional' }),
          makeRelation('studied_under', 'plato'),
        ],
      }),
      makeThinker('pyrrho'),
    ],
  }),
);

const chain = (steps: PathStep[] | null) =>
  steps?.map((step) => `${step.from} ${describeStep(step)} ${step.to}`);

describe('shortestPath', () => {
  it('returns an empty chain from a thinker to themselves', () => {
    expect(shortestPath(edges, 'plato', 'plato')).toEqual([]);
  });

  it('returns null when no chain of relations exists', () => {
    expect(shortestPath(edges, 'thales', 'pyrrho')).toBeNull();
  });

  it('walks relations in either direction and phrases each step from the walker’s side', () => {
    expect(chain(shortestPath(edges, 'thales', 'heraclitus'))).toEqual([
      'thales taught anaximander',
      'anaximander taught anaximenes',
      'anaximenes was criticized by plato',
      'plato was influenced by heraclitus',
    ]);
  });

  it('uses the most certain relation between two thinkers', () => {
    expect(chain(shortestPath(edges, 'aristotle', 'plato'))).toEqual([
      'aristotle studied under plato',
    ]);
  });
});

describe('describeStep', () => {
  it('reads symmetric relations the same both ways', () => {
    const [step] =
      shortestPath(
        compileGraph(
          makeDataset({
            thinkers: [
              makeThinker('marx'),
              makeThinker('engels', { relations: [makeRelation('collaborated', 'marx')] }),
            ],
          }),
        ).edges,
        'marx',
        'engels',
      ) ?? [];
    expect(step && describeStep(step)).toBe('collaborated with');
  });
});
