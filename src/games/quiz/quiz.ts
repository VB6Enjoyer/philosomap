/** Quiz: questions on the map's thinkers, half to choose an answer from and half to type one. */
import type { GraphIndex } from '../../data/graphIndex.ts';
import type { Details } from '../../data/schema.ts';
import { shuffled, type Random } from '../random.ts';
import { ANY_ANSWER_TOPICS, ONE_ANSWER_TOPICS, prepareQuiz, type Question } from './questions.ts';

export const CHOICE_POINTS = 5;
export const TYPED_POINTS = 15;
const TYPED_QUESTIONS = 5;

export interface QuizQuestion extends Question {
  /** Whether the player types a name, unless they ask for the choices. */
  isTyped: boolean;
}

export interface QuizAnswer {
  /** Null for a question given up. */
  id: string | null;
  hadChoices: boolean;
}

/** One question on each topic, a choice and a typed one in turn. */
export function pickQuiz(
  world: GraphIndex,
  texts: Details['thinkers'],
  random: Random,
): QuizQuestion[] {
  const source = prepareQuiz(world, texts, random);
  const topics = shuffled(ANY_ANSWER_TOPICS, random);
  const typed = topics.slice(0, TYPED_QUESTIONS);
  const choices = shuffled([...topics.slice(TYPED_QUESTIONS), ...ONE_ANSWER_TOPICS], random);
  return choices.flatMap((choice, index) =>
    [
      { topic: choice, isTyped: false },
      { topic: typed[index], isTyped: true },
    ].flatMap(({ topic, isTyped }) => {
      const question = topic?.(source);
      return question ? [{ ...question, isTyped }] : [];
    }),
  );
}

export function maxQuizPoints({ isTyped }: QuizQuestion): number {
  return isTyped ? TYPED_POINTS : CHOICE_POINTS;
}

export function quizPoints(question: QuizQuestion, { id, hadChoices }: QuizAnswer): number {
  if (id === null || !question.rightIds.has(id)) return 0;
  return hadChoices ? CHOICE_POINTS : maxQuizPoints(question);
}
