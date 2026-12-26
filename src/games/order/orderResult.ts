import type { GraphIndex } from '../../data/graphIndex.ts';
import { formatDate } from '../../format/dates.ts';
import { countOf, type GameResult, type Mark, type ResultRow } from '../result.ts';
import { inOrder, maxOrderPoints, orderPoints } from './order.ts';

/** @param answers The order the player gave the thinkers of each round. */
export function orderResult(
  world: GraphIndex,
  answers: readonly (readonly string[])[],
): GameResult {
  const points = answers.map((ids) => orderPoints(world, ids));
  return {
    points: points.reduce((sum, value) => sum + value, 0),
    maxPoints: answers.reduce((sum, { length }) => sum + maxOrderPoints(length), 0),
    sections: answers.map((ids, index) => ({
      heading: `Round ${index + 1} (${countOf(points[index]!, 'point')})`,
      isRoute: false,
      rows: orderRows(world, ids),
    })),
  };
}

/** The thinkers of a round in the right order, each with how far from it the player put them. */
export function orderRows(world: GraphIndex, ids: readonly string[]): ResultRow[] {
  return inOrder(world, ids).map((id, position) => {
    const thinker = world.thinkers.get(id);
    const placesOff = Math.abs(ids.indexOf(id) - position);
    return {
      thinkerIds: [id],
      name: thinker?.name ?? id,
      ...(thinker?.born && { secret: `born ${formatDate(thinker.born)}` }),
      note: placesOff === 0 ? 'right place' : `${countOf(placesOff, 'place')} off`,
      isAnswer: true,
      mark: markOf(placesOff),
    };
  });
}

function markOf(placesOff: number): Mark {
  if (placesOff === 0) return 'right';
  return placesOff === 1 ? 'close' : 'wrong';
}
