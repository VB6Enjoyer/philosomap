import { describe, expect, it } from 'vitest';
import { compileGraph } from '../../data/compile.ts';
import { indexGraph } from '../../data/graphIndex.ts';
import { makeDataset, makeRelation, makeThinker } from '../../data/testing/factories.ts';
import { connectionsOf, describeRelations, relationsBetween } from '../connections.ts';
import { seededRandom } from '../random.ts';
import { gameWorld } from '../world.ts';
import { connectPoints, hasArrived, pickPair, startConnect, stepBack, stepTo } from './connect.ts';

/** a – b – c – d, one taught by the next, and `minor`, who links a to d. */
const INDEX = indexGraph(
  compileGraph(
    makeDataset({
      thinkers: [
        makeThinker('a', {
          relations: [
            makeRelation('studied_under', 'b'),
            makeRelation('critiqued', 'b'),
            makeRelation('influenced_by', 'minor'),
          ],
        }),
        makeThinker('b', { relations: [makeRelation('studied_under', 'c')] }),
        makeThinker('c', { relations: [makeRelation('studied_under', 'd')] }),
        makeThinker('d', { relations: [makeRelation('influenced_by', 'minor')] }),
        makeThinker('minor', { tier: 4 }),
      ],
    }),
  ),
);
const EASY = gameWorld(INDEX, 'easy');

describe('gameWorld', () => {
  it('has only the thinkers of the difficulty, and the relations among them', () => {
    expect([...EASY.thinkers.keys()]).toEqual(['a', 'b', 'c', 'd']);
    expect(EASY.graph.edges.some(({ target }) => target === 'minor')).toBe(false);
    expect(gameWorld(INDEX, 'impossible').thinkers.has('minor')).toBe(true);
  });
});

describe('pickPair', () => {
  it('picks two thinkers as far apart as the difficulty asks', () => {
    for (let seed = 0; seed < 20; seed++) {
      const pair = pickPair(EASY, 'easy', seededRandom(String(seed)))!;
      expect([2, 3]).toContain(pair.shortest.length);
      expect(pair.shortest[0]!.from).toBe(pair.startId);
      expect(pair.shortest.at(-1)!.to).toBe(pair.goalId);
    }
  });

  it('gives everyone the same pair for the same seed', () => {
    const pick = () => pickPair(EASY, 'easy', seededRandom('2026-12-26'));
    expect(pick()).toEqual(pick());
  });

  it('finds none where no two are far enough apart', () => {
    expect(pickPair(EASY, 'impossible', seededRandom('x'))).toBeNull();
  });
});

describe('connectionsOf', () => {
  it('lists everyone once, the best-known first, with all they had to do with each other', () => {
    const all = connectionsOf(gameWorld(INDEX, 'impossible'), 'a');
    expect(all.map(({ id }) => id)).toEqual(['b', 'minor']);
    expect(all[0]!.relation).toBe('critiqued and studied under');
  });
});

describe('relations between two thinkers', () => {
  it('are found from either side, and put in words from the first', () => {
    expect(relationsBetween(EASY, 'b', 'a').map(({ type }) => type)).toHaveLength(2);
    expect(describeRelations(EASY, 'c', 'b')).toBe('c taught b');
    expect(describeRelations(EASY, 'b', 'c')).toBe('b studied under c');
    expect(describeRelations(EASY, 'a', 'c')).toBeNull();
  });
});

describe('a game', () => {
  const pair = pickPairFrom('a', 'c');

  it('is won on arriving, with full points for a shortest route', () => {
    const state = ['b', 'c'].reduce(stepTo, startConnect(pair));
    expect(hasArrived(state, pair)).toBe(true);
    expect(connectPoints(state, pair)).toBe(200);
  });

  it('counts going back as a step, so that trying every way out costs points', () => {
    const lost = stepBack(stepTo(startConnect(pair), 'b'));
    expect(lost.route).toEqual(['a']);
    const state = ['b', 'c'].reduce(stepTo, lost);
    expect(state.steps).toBe(4);
    expect(connectPoints(state, pair)).toBe(100);
  });

  it('cannot go back from the start', () => {
    expect(stepBack(startConnect(pair))).toEqual(startConnect(pair));
  });

  it('gives no points without arriving', () => {
    expect(connectPoints(stepTo(startConnect(pair), 'b'), pair)).toBe(0);
  });
});

/** The pair of these two, whichever seed leads to it. */
function pickPairFrom(startId: string, goalId: string) {
  for (let seed = 0; seed < 200; seed++) {
    const pair = pickPair(EASY, 'easy', seededRandom(String(seed)));
    if (pair?.startId === startId && pair.goalId === goalId) return pair;
  }
  throw new Error(`No seed leads from ${startId} to ${goalId}`);
}
