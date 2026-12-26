import { describe, expect, it } from 'vitest';
import { compileGraph } from '../../data/compile.ts';
import { indexGraph } from '../../data/graphIndex.ts';
import type { Thinker } from '../../data/schema.ts';
import { makeDataset, makeThinker } from '../../data/testing/factories.ts';
import { seededRandom } from '../random.ts';
import { resultText } from '../result.ts';
import { gameWorld } from '../world.ts';
import { nameBook, whoIsNamed } from './names.ts';
import { POINTS_PER_NAME, pickTopics, quickFirePoints } from './quickFire.ts';
import { quickFireResult } from './quickFireResult.ts';

const indexOf = (thinkers: Thinker[]) => indexGraph(compileGraph(makeDataset({ thinkers })));
const BRAZIL = { place: 'Recife', modern_country: 'Brazil' };
const brazilian = (id: string, overrides: Partial<Thinker> = {}) =>
  makeThinker(id, { tier: 1, origin: BRAZIL, ...overrides });
const topicsFrom = (thinkers: Thinker[], seed = 'x') => {
  const index = indexOf(thinkers);
  return pickTopics(gameWorld(index, 'easy'), index, seededRandom(seed));
};
const isOnBrazil = ({ title }: { title: string }) => title.includes('Brazil');

describe('pickTopics', () => {
  const FOUR = ['a', 'b', 'c', 'd'].map((id) => brazilian(id));

  it('counts everyone on the map, the best known first, whatever the difficulty', () => {
    const topics = topicsFrom([brazilian('obscure', { tier: 4 }), ...FOUR]);
    expect(topics.find(isOnBrazil)?.ids).toEqual(['a', 'b', 'c', 'd', 'obscure']);
  });

  it('leaves out topics with too few thinkers of the difficulty', () => {
    const topics = topicsFrom([...FOUR.slice(1), brazilian('obscure', { tier: 4 })]);
    expect(topics.some(isOnBrazil)).toBe(false);
  });

  it('asks for either end of a relation', () => {
    const relations = [
      { type: 'influenced_by' as const, target: 'kant', confidence: 'documented' as const },
    ].map((relation) => ({ ...relation, note: 'Read Kant.', sources: ['Source'] }));
    const readers = ['a', 'b', 'c', 'd'].map((id) => makeThinker(id, { tier: 1, relations }));
    const kant = makeThinker('kant', { name: 'Kant', tier: 1 });
    expect(topicsFrom([kant, ...readers])).toContainEqual({
      title: 'Thinkers influenced by Kant',
      ids: ['a', 'b', 'c', 'd'],
    });
  });

  it('gives the same topics for the same seed', () => {
    expect(topicsFrom(FOUR, 'same')).toEqual(topicsFrom(FOUR, 'same'));
  });
});

describe('whoIsNamed', () => {
  const book = nameBook([
    makeThinker('mill-senior', { name: 'James Mill', tier: 2 }),
    makeThinker('mill', { name: 'John Stuart Mill', tier: 1 }),
    makeThinker('beauvoir', { name: 'Simone de Beauvoir' }),
    makeThinker('diogenes', { name: 'Diogenes of Sinope' }),
    makeThinker('laozi', { name: 'Laozi', alt_names: ['Lao Tzu'] }),
    makeThinker('nietzsche', { name: 'Friedrich Nietzsche' }),
    makeThinker('mises', { name: 'Ludwig von Mises' }),
    makeThinker('moses', { name: 'Moses' }),
    makeThinker('zhu-xi', { name: 'Zhu Xi' }),
  ]);
  const named = (typed: string, ...wanted: string[]) => whoIsNamed(book, typed, new Set(wanted));

  it('knows a thinker by the whole name, the surname, another name or without an epithet', () => {
    expect(named('Simone de Beauvoir')).toBe('beauvoir');
    expect(named('beauvoir')).toBe('beauvoir');
    expect(named('LAO TZU')).toBe('laozi');
    expect(named('Diogenes')).toBe('diogenes');
  });

  it('takes a shared surname for whom the topic wants, or else for the best known', () => {
    expect(named('Mill', 'mill-senior')).toBe('mill-senior');
    expect(named('Mill')).toBe('mill');
  });

  it('forgives a slip, and takes it for whom the topic wants before anyone else', () => {
    expect(named('Nietsche')).toBe('nietzsche');
    expect(named('Moises', 'mises')).toBe('mises');
    expect(named('Moises', 'moses')).toBe('moses');
    expect(named('Nxxxxxche')).toBeNull();
  });

  it('does not take one thinker for a slip in the name of another', () => {
    expect(named('Moses', 'mises')).toBe('moses');
  });

  it('does not know a thinker by a place, two letters or nothing at all', () => {
    expect(named('Sinope', 'diogenes')).toBeNull();
    expect(named('Xi', 'zhu-xi')).toBeNull();
    expect(named(' - ', 'mill')).toBeNull();
  });
});

describe('quickFireResult', () => {
  const index = indexOf([makeThinker('kant', { name: 'Kant' }), makeThinker('hegel')]);
  const topics = [
    { title: 'Philosophers, Modern', ids: ['kant', 'hegel'] },
    { title: 'Critics of Kant', ids: ['hegel'] },
  ];
  const challenge = { game: 'quick-fire', difficulty: 'easy', seed: 'abcdef' } as const;
  const answers = (hadClock: boolean) => [
    { namedIds: ['kant'], hadClock },
    { namedIds: [], hadClock },
  ];

  it('gives points for every name', () => {
    expect(quickFirePoints({ namedIds: ['kant', 'hegel'], hadClock: true })).toBe(
      2 * POINTS_PER_NAME,
    );
    expect(quickFireResult(index, topics, answers(true)).points).toBe(POINTS_PER_NAME);
  });

  it('is not ranked without a clock', () => {
    expect(quickFireResult(index, topics, answers(true)).unrankedBecause).toBeUndefined();
    expect(quickFireResult(index, topics, answers(false)).unrankedBecause).toBe('without a clock');
  });

  it('shares the topics only along with the answers', () => {
    const text = (hasAnswers: boolean) =>
      resultText(challenge, quickFireResult(index, topics, answers(true)), 'https://x.org', {
        hasAnswers,
      }).split('\n');
    expect(text(true).slice(1, 4)).toEqual([
      '10 points',
      'Round 1: 1 named. Philosophers, Modern: Kant',
      'Round 2: 0 named. Critics of Kant',
    ]);
    expect(text(false).slice(1, 4)).toEqual(['10 points', 'Round 1: 1 named', 'Round 2: 0 named']);
  });
});
