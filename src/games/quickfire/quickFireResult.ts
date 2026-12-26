import type { GraphIndex } from '../../data/graphIndex.ts';
import type { GameResult } from '../result.ts';
import { quickFirePoints, type QuickFireAnswer, type Topic } from './quickFire.ts';

export function quickFireResult(
  index: GraphIndex,
  topics: readonly Topic[],
  answers: readonly QuickFireAnswer[],
): GameResult {
  const hadClock = answers.every((answer) => answer.hadClock);
  return {
    points: answers.reduce((sum, answer) => sum + quickFirePoints(answer), 0),
    maxPoints: null,
    ...(!hadClock && { unrankedBecause: 'without a clock' }),
    sections: answers.map(({ namedIds }, round) => ({
      heading: `Round ${round + 1}: ${namedIds.length} named`,
      topic: topics[round]!.title,
      isRoute: false,
      rows: namedIds.map((id) => ({
        thinkerIds: [id],
        name: index.thinkers.get(id)?.name ?? id,
        note: '',
        isAnswer: true,
      })),
    })),
  };
}
