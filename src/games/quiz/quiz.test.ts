import { describe, expect, it } from 'vitest';
import { compileDetails, compileGraph } from '../../data/compile.ts';
import { indexGraph } from '../../data/graphIndex.ts';
import type { Thinker } from '../../data/schema.ts';
import {
  makeDataset,
  makeRelation,
  makeSchool,
  makeThinker,
} from '../../data/testing/factories.ts';
import { seededRandom } from '../random.ts';
import { CHOICE_POINTS, TYPED_POINTS, pickQuiz, quizPoints, type QuizQuestion } from './quiz.ts';
import { quizResult } from './quizResult.ts';

const COUNTRIES = ['Canada', 'United States', 'Brazil'];
const SCHOOLS = ['stoicism', 'marxism', 'pragmatism'];

/** Thirty thinkers in circles of three, each circle with every kind of relation. */
const THINKERS = Array.from({ length: 30 }, (_, index): Thinker => {
  const first = index - (index % 3);
  const other = `t${index === first ? first + 1 : first}`;
  return makeThinker(`t${index}`, {
    name: `Thinker${'abcdefghijklmnopqrstuvwxyzABCD'[index]}`,
    origin: { place: 'Somewhere', modern_country: COUNTRIES[Math.floor(index / 10)]! },
    schools: [SCHOOLS[Math.floor(index / 10)]!],
    works: [{ title: `Work ${index}` }],
    key_ideas: [{ title: `Idea ${index}`, text: 'What it says.' }],
    relations: [
      makeRelation('influenced_by', other),
      makeRelation('critiqued', other),
      ...(index === first ? [] : [makeRelation('studied_under', other)]),
      ...(index === first + 1
        ? [makeRelation('collaborated', other), makeRelation('debated', other)]
        : []),
    ],
  });
});
const DATASET = makeDataset({
  thinkers: THINKERS,
  schools: SCHOOLS.map((id) => makeSchool(id)),
});
const WORLD = indexGraph(compileGraph(DATASET));
const TEXTS = compileDetails(DATASET).thinkers;
const quizOf = (seed: string) => pickQuiz(WORLD, TEXTS, seededRandom(seed));
const allQuestions = Array.from({ length: 30 }, (_, seed) => quizOf(String(seed))).flat();
const asked = (pattern: RegExp) => {
  const found = allQuestions.filter(({ prompt }) => pattern.test(prompt));
  expect(found.length).toBeGreaterThan(0);
  return found;
};

describe('pickQuiz', () => {
  it('asks ten questions, worth 100 points, half of them to type', () => {
    const quiz = quizOf('x');
    expect(quiz.map(({ isTyped }) => isTyped)).toEqual(
      Array.from({ length: 10 }, (_, index) => index % 2 === 1),
    );
    expect(quizResult(WORLD, quiz, quiz.map(rightly)).points).toBe(100);
    expect(quizOf('x')).toEqual(quiz);
  });

  it('offers four different answers, of which one is right', () => {
    for (const { choiceIds, rightIds } of allQuestions) {
      expect(new Set(choiceIds).size).toBe(4);
      expect(choiceIds.filter((id) => rightIds.has(id))).toHaveLength(1);
    }
  });

  it('offers no one the map connects to whom it asks about, as they could be right as well', () => {
    for (const { subjectId, choiceIds, rightIds } of allQuestions) {
      if (!subjectId) continue;
      const wrongIds = choiceIds.filter((id) => !rightIds.has(id));
      const linked = WORLD.graph.edges.filter(
        ({ source, target }) =>
          (source === subjectId && wrongIds.includes(target)) ||
          (target === subjectId && wrongIds.includes(source)),
      );
      expect(linked).toEqual([]);
      expect(wrongIds).not.toContain(subjectId);
    }
  });

  it('asks about relations the right way round', () => {
    const teachersOf = (id: string) =>
      THINKERS.find((thinker) => thinker.id === id)!
        .relations.filter(({ type }) => type === 'studied_under')
        .map(({ target }) => target);
    for (const { subjectId, rightIds } of asked(/^Who taught/)) {
      expect([...rightIds]).toEqual(teachersOf(subjectId!));
    }
    for (const { subjectId, rightIds } of asked(/^Who studied under/)) {
      for (const id of rightIds) expect(teachersOf(id)).toContain(subjectId);
    }
  });

  it('takes everyone from a country, and of a school, for a right answer', () => {
    for (const { rightIds } of [...asked(/^Who was born/), ...asked(/^Who belongs/)]) {
      expect(rightIds.size).toBe(10);
    }
    expect(asked(/United States/)[0]!.prompt).toBe(
      'Who was born in what is now the United States?',
    );
  });

  it('gives only choices for ideas, which more than one thinker may have had', () => {
    for (const { isTyped } of asked(/^Whose idea/)) expect(isTyped).toBe(false);
  });
});

describe('quizPoints', () => {
  const question = { ...quizOf('x')[1]!, rightIds: new Set(['t1']) };

  it('gives more for a name typed than for one chosen', () => {
    expect(quizPoints(question, { id: 't1', hadChoices: false })).toBe(TYPED_POINTS);
    expect(quizPoints(question, { id: 't1', hadChoices: true })).toBe(CHOICE_POINTS);
  });

  it('gives nothing for a wrong name or none', () => {
    expect(quizPoints(question, { id: 't2', hadChoices: false })).toBe(0);
    expect(quizPoints(question, { id: null, hadChoices: true })).toBe(0);
  });
});

function rightly({ rightIds, isTyped }: QuizQuestion) {
  return { id: [...rightIds][0]!, hadChoices: !isTyped };
}
