import { Fragment, useState, type ReactNode } from 'react';
import { PageHeading } from './PageHeading.tsx';
import { countOf } from './result.ts';

interface RoundsProps<Question, Answer> {
  questions: readonly Question[];
  /** What one of them is called, such as "Question". */
  noun: string;
  pointsOf: (question: Question, answer: Answer) => number;
  ask: (question: Question, onAnswer: (answer: Answer) => void) => ReactNode;
  /** Says how the answer went, in a few words. */
  verdict: (question: Question, answer: Answer) => string;
  /** The answer in words, told back when it earned nothing; null for none given. */
  nameOf?: (answer: Answer) => string | null;
  /** Shows what would have been right. */
  review: (question: Question, answer: Answer) => ReactNode;
  onFinish: (answers: readonly Answer[]) => void;
}

/** A game of several questions, each answered once and then explained. */
export function Rounds<Question, Answer>({
  questions,
  noun,
  pointsOf,
  ask,
  verdict,
  nameOf,
  review,
  onFinish,
}: RoundsProps<Question, Answer>) {
  const [answers, setAnswers] = useState<readonly Answer[]>([]);
  const [current, setCurrent] = useState(0);
  const question = questions[current];
  if (question === undefined) return <p>There are not enough thinkers to ask about here.</p>;

  const answer = answers[current];
  const missed = answer !== undefined && pointsOf(question, answer) === 0 ? nameOf?.(answer) : null;
  const isLast = current === questions.length - 1;
  const points = answers.reduce((sum, each, index) => sum + pointsOf(questions[index]!, each), 0);
  return (
    <Fragment key={current}>
      <PageHeading level={2} takesFocus={current > 0}>
        {noun} {current + 1} of {questions.length}
      </PageHeading>
      <p className="games-note">{countOf(points, 'point')} so far</p>
      {answer === undefined ? (
        ask(question, (given) => setAnswers([...answers, given]))
      ) : (
        <div className="review">
          <PageHeading level={2} takesFocus>
            {verdict(question, answer)}
          </PageHeading>
          {missed && <p>You said: {missed}.</p>}
          {review(question, answer)}
          <button
            type="button"
            className="game-button game-button-main"
            onClick={() => (isLast ? onFinish(answers) : setCurrent(current + 1))}
          >
            {isLast ? 'See your result' : `Next ${noun.toLowerCase()}`}
          </button>
        </div>
      )}
    </Fragment>
  );
}

/** The verdict on an answer that is either right or not. */
export function rightOrNot(points: number): string {
  return points > 0 ? `Right: ${countOf(points, 'point')}` : 'Not this time';
}
