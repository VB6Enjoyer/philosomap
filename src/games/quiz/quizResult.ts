import type { GraphIndex } from '../../data/graphIndex.ts';
import { MARK_LABELS, type GameResult } from '../result.ts';
import { maxQuizPoints, quizPoints, type QuizAnswer, type QuizQuestion } from './quiz.ts';

export function quizResult(
  world: GraphIndex,
  questions: readonly QuizQuestion[],
  answers: readonly QuizAnswer[],
): GameResult {
  const points = questions.map((question, index) => quizPoints(question, answers[index]!));
  return {
    points: points.reduce((sum, value) => sum + value, 0),
    maxPoints: questions.reduce((sum, question) => sum + maxQuizPoints(question), 0),
    sections: [
      {
        heading: 'Questions',
        isRoute: false,
        rows: questions.map((question, index) => {
          const mark = points[index]! > 0 ? 'right' : 'wrong';
          const shownId = rightAnswerTo(question, answers[index]!);
          return {
            thinkerIds: [shownId],
            name: question.short,
            secret: world.thinkers.get(shownId)?.name ?? shownId,
            note: MARK_LABELS[mark],
            isAnswer: false,
            areFacesSecret: true,
            mark,
          };
        }),
      },
    ],
  };
}

/** The player's own answer if it was right, or else the one among the choices. */
export function rightAnswerTo({ rightIds, choiceIds }: QuizQuestion, { id }: QuizAnswer): string {
  if (id !== null && rightIds.has(id)) return id;
  return choiceIds.find((choice) => rightIds.has(choice))!;
}
