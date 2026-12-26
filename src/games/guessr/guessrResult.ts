import type { GraphIndex } from '../../data/graphIndex.ts';
import type { Coordinates } from '../../data/schema.ts';
import type { GameResult, Mark } from '../result.ts';
import {
  FULL_POINTS_KM,
  MAX_POINTS,
  distanceKm,
  formatKm,
  guessPoints,
  type Birthplace,
} from './guessr.ts';

/** Pins this near still show that the player knew the region. */
const CLOSE_KM = 1000;

export function guessrResult(
  world: GraphIndex,
  birthplaces: readonly Birthplace[],
  pins: readonly Coordinates[],
): GameResult {
  return {
    points: birthplaces.reduce(
      (sum, birthplace, round) => sum + guessPoints(birthplace, pins[round]!),
      0,
    ),
    maxPoints: birthplaces.length * MAX_POINTS,
    sections: [
      {
        heading: 'Birthplaces',
        isRoute: false,
        rows: birthplaces.map((birthplace, round) => {
          const { thinkerId, coordinates } = birthplace;
          const distance = distanceKm(coordinates, pins[round]!);
          return {
            thinkerIds: [thinkerId],
            name: world.thinkers.get(thinkerId)?.name ?? thinkerId,
            secret: placeText(birthplace),
            note: `${formatKm(distance)} off`,
            isAnswer: false,
            mark: markOf(distance),
          };
        }),
      },
    ],
  };
}

/** "Königsberg, today’s Russia". */
export function placeText({ place, country }: Birthplace): string {
  return country ? `${place}, today’s ${country}` : place;
}

function markOf(km: number): Mark {
  if (km <= FULL_POINTS_KM) return 'right';
  return km <= CLOSE_KM ? 'close' : 'wrong';
}
