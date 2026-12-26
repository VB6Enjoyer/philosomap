import type { GraphIndex } from '../../data/graphIndex.ts';
import { countOf, type GameResult } from '../result.ts';
import { MAX_ROUND_POINTS, riddlePoints, type Riddle, type RiddleState } from './whoAmI.ts';

/** @param rounds How each riddle ended, in the same order. */
export function whoAmIResult(
  world: GraphIndex,
  riddles: readonly Riddle[],
  rounds: readonly RiddleState[],
): GameResult {
  const points = rounds.map((round, index) => riddlePoints(round, riddles[index]!));
  return {
    points: points.reduce((sum, value) => sum + value, 0),
    maxPoints: riddles.length * MAX_ROUND_POINTS,
    sections: [
      {
        heading: 'Thinkers',
        isRoute: false,
        rows: rounds.map(({ outcome, shown }, index) => {
          const { thinkerId } = riddles[index]!;
          return {
            thinkerIds: [thinkerId],
            name: world.thinkers.get(thinkerId)?.name ?? thinkerId,
            note:
              outcome === 'found'
                ? `${countOf(shown, 'clue')}, ${countOf(points[index]!, 'point')}`
                : 'not found',
            isAnswer: true,
          };
        }),
      },
    ],
  };
}
