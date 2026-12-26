import type { GraphIndex } from '../../data/graphIndex.ts';
import { connectionsOf } from '../connections.ts';
import { countOf, type GameResult, type ResultRow } from '../result.ts';
import {
  POINTS_PER_STEP,
  connectPoints,
  hasArrived,
  type ConnectState,
  type Pair,
} from './connect.ts';

export function connectResult(world: GraphIndex, state: ConnectState, pair: Pair): GameResult {
  const shortestRoute = [pair.startId, ...pair.shortest.map(({ to }) => to)];
  const steps = countOf(state.steps, 'step');
  return {
    points: connectPoints(state, pair),
    maxPoints: pair.shortest.length * POINTS_PER_STEP,
    sections: [
      {
        heading: hasArrived(state, pair) ? `My route (${steps})` : `Given up after ${steps}`,
        isRoute: true,
        rows: routeRows(world, state.route, pair),
      },
      {
        heading: `A shortest route (${countOf(pair.shortest.length, 'step')})`,
        isRoute: true,
        rows: routeRows(world, shortestRoute, pair),
      },
    ],
  };
}

function routeRows(world: GraphIndex, route: readonly string[], pair: Pair): ResultRow[] {
  return route.map((id, index) => {
    const from = route[index - 1];
    const step = from && connectionsOf(world, from).find((connection) => connection.id === id);
    return {
      thinkerIds: [id],
      name: world.thinkers.get(id)?.name ?? id,
      note: step ? step.relation : '',
      isAnswer: id !== pair.startId && id !== pair.goalId,
    };
  });
}
