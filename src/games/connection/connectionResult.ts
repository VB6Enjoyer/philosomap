import type { GraphIndex } from '../../data/graphIndex.ts';
import { describeRelations } from '../connections.ts';
import { MARK_LABELS, type GameResult } from '../result.ts';
import {
  CONNECTION_LABELS,
  POINTS_PER_ROUND,
  connectionPoints,
  type ConnectionKind,
  type ConnectionRound,
} from './connection.ts';

export function connectionResult(
  world: GraphIndex,
  rounds: readonly ConnectionRound[],
  answers: readonly ConnectionKind[],
): GameResult {
  const nameOf = (id: string) => world.thinkers.get(id)?.name ?? id;
  const points = rounds.map((round, index) => connectionPoints(round, answers[index]!));
  return {
    points: points.reduce((sum, value) => sum + value, 0),
    maxPoints: rounds.length * POINTS_PER_ROUND,
    sections: [
      {
        heading: 'Connections',
        isRoute: false,
        rows: rounds.map(({ ids }, index) => {
          const mark = points[index]! > 0 ? 'right' : 'wrong';
          return {
            thinkerIds: ids,
            name: ids.map(nameOf).join(' and '),
            secret: describeRelations(world, ...ids) ?? CONNECTION_LABELS.none,
            note: MARK_LABELS[mark],
            isAnswer: false,
            mark,
          };
        }),
      },
    ],
  };
}
