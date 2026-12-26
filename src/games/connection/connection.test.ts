import { describe, expect, it } from 'vitest';
import { compileGraph } from '../../data/compile.ts';
import { indexGraph } from '../../data/graphIndex.ts';
import { makeDataset, makeRelation, makeThinker } from '../../data/testing/factories.ts';
import { seededRandom } from '../random.ts';
import { POINTS_PER_ROUND, ROUNDS, connectionPoints, pickConnections } from './connection.ts';
import { connectionResult } from './connectionResult.ts';

/** Thirty thinkers, each taught and criticized by the one before. */
const CHAIN = indexGraph(
  compileGraph(
    makeDataset({
      thinkers: Array.from({ length: 30 }, (_, index) =>
        makeThinker(`t${index}`, {
          relations:
            index === 0
              ? []
              : [
                  makeRelation('studied_under', `t${index - 1}`),
                  makeRelation('critiqued', `t${index - 1}`),
                ],
        }),
      ),
    }),
  ),
);
const seeds = Array.from({ length: 30 }, (_, seed) => String(seed));
const allRounds = seeds.flatMap((seed) => pickConnections(CHAIN, seededRandom(seed)));
const stepsApart = ([one, other]: readonly [string, string]) =>
  Math.abs(Number(one.slice(1)) - Number(other.slice(1)));

describe('pickConnections', () => {
  it('asks about each thinker once in a game', () => {
    const rounds = pickConnections(CHAIN, seededRandom('x'));
    const ids = rounds.flatMap((round) => round.ids);
    expect(rounds.length).toBeGreaterThan(ROUNDS / 2);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('takes any relation between the two for right', () => {
    const connected = allRounds.filter(({ ids }) => stepsApart(ids) === 1);
    expect(connected.length).toBeGreaterThan(0);
    for (const round of connected) {
      expect(round.kinds.toSorted()).toEqual(['critiqued', 'studied_under']);
      expect(connectionPoints(round, 'critiqued')).toBe(POINTS_PER_ROUND);
      expect(connectionPoints(round, 'none')).toBe(0);
    }
  });

  it('sometimes asks about two who are not connected, and not all but connected either', () => {
    const unconnected = allRounds.filter(({ kinds }) => kinds.includes('none'));
    expect(unconnected.length).toBeGreaterThan(0);
    expect(unconnected.length).toBeLessThan(allRounds.length / 2);
    for (const { ids } of unconnected) expect(stepsApart(ids)).toBeGreaterThan(1);
  });

  it('leaves out relations in dispute', () => {
    const disputed = { ...makeRelation('influenced_by', 'a'), confidence: 'contested' as const };
    const world = indexGraph(
      compileGraph(
        makeDataset({
          thinkers: [makeThinker('a'), makeThinker('b', { relations: [disputed] })],
        }),
      ),
    );
    for (const seed of seeds) expect(pickConnections(world, seededRandom(seed))).toEqual([]);
  });
});

describe('connectionResult', () => {
  it('keeps the relation apart from the question', () => {
    const rounds = [{ ids: ['t1', 't0'], kinds: ['studied_under', 'critiqued'] }] as const;
    const { points, maxPoints, sections } = connectionResult(CHAIN, rounds, ['debated']);
    expect([points, maxPoints]).toEqual([0, POINTS_PER_ROUND]);
    expect(sections[0]!.rows[0]).toMatchObject({
      name: 't1 and t0',
      secret: 't1 critiqued and studied under t0',
      note: 'wrong',
    });
  });
});
