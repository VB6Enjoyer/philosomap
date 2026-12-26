import { useEffect, useMemo, useState } from 'react';
import type { GraphIndex } from '../data/graphIndex.ts';
import type { Details } from '../data/schema.ts';
import { dayOf, type Challenge, type GameId } from './challenge.ts';
import { ConnectGame } from './connect/ConnectGame.tsx';
import { ConnectionGame } from './connection/ConnectionGame.tsx';
import { loadDetails, loadIndex, loadWorldOutline } from './gameData.ts';
import { GAME_INFO, challengeLabel } from './gameInfo.ts';
import { GuessrGame } from './guessr/GuessrGame.tsx';
import type { WorldOutline } from './guessr/outline.ts';
import { OrderGame } from './order/OrderGame.tsx';
import { PageHeading } from './PageHeading.tsx';
import { playerScores } from './playerScores.ts';
import { QuickFireGame } from './quickfire/QuickFireGame.tsx';
import { QuizGame } from './quiz/QuizGame.tsx';
import { ResultView } from './ResultView.tsx';
import type { GameResult } from './result.ts';
import { gameWorld } from './world.ts';
import { WhoAmIGame } from './whoami/WhoAmIGame.tsx';

interface GamePageProps {
  challenge: Challenge;
  takesFocus: boolean;
}

/** One game, from its questions to its result. */
export function GamePage({ challenge, takesFocus }: GamePageProps) {
  const { title } = GAME_INFO[challenge.game];
  return (
    <>
      <p className="eyebrow">
        <a href="#/">Games</a> · {challengeLabel(challenge)}
      </p>
      <PageHeading takesFocus={takesFocus}>{title}</PageHeading>
      <LoadedGame challenge={challenge} />
    </>
  );
}

const NO_TEXTS: Details = {
  thinkers: {},
  schools: {},
  edges: {},
  concepts: {},
  conceptLinks: {},
};

const NO_OUTLINE: WorldOutline = { land: '', borders: '' };

/** Games that ask about what the texts say, or explain their answers with them. */
const GAMES_WITH_TEXTS: ReadonlySet<GameId> = new Set(['who-am-i', 'quiz', 'connection']);

interface GameData {
  index: GraphIndex;
  /** Empty for the games that do without. */
  details: Details;
  /** Likewise. */
  outline: WorldOutline;
}

type LoadState =
  { status: 'loading' } | { status: 'failed' } | { status: 'loaded'; data: GameData };

function LoadedGame({ challenge }: { challenge: Challenge }) {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [result, setResult] = useState<GameResult | null>(null);
  const needsMap = challenge.game === 'guessr';
  const needsTexts = GAMES_WITH_TEXTS.has(challenge.game);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadIndex(),
      needsTexts ? loadDetails() : NO_TEXTS,
      needsMap ? loadWorldOutline() : NO_OUTLINE,
    ]).then(
      ([index, details, outline]) => {
        if (!cancelled) setState({ status: 'loaded', data: { index, details, outline } });
      },
      (error: unknown) => {
        console.error('Could not load the game:', error);
        if (!cancelled) setState({ status: 'failed' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [needsTexts, needsMap]);

  if (state.status === 'failed') {
    return (
      <p role="alert">
        The game could not be loaded.{' '}
        <button type="button" className="link-button" onClick={() => window.location.reload()}>
          Try again
        </button>
      </p>
    );
  }
  if (state.status === 'loading') return <p role="status">Loading the thinkers…</p>;
  if (result) return <ResultView index={state.data.index} challenge={challenge} result={result} />;
  return (
    <Game
      challenge={challenge}
      data={state.data}
      onFinish={(finished) => {
        if (!finished.unrankedBecause) {
          playerScores.record(challenge, finished.points, dayOf(new Date()));
        }
        setResult(finished);
      }}
    />
  );
}

interface GameProps {
  challenge: Challenge;
  data: GameData;
  onFinish: (result: GameResult) => void;
}

function Game({ challenge, data: { index, details, outline }, onFinish }: GameProps) {
  const world = useMemo(() => gameWorld(index, challenge.difficulty), [index, challenge]);
  const shared = { world, challenge, onFinish };
  switch (challenge.game) {
    case 'connect':
      return <ConnectGame {...shared} />;
    case 'who-am-i':
      return <WhoAmIGame {...shared} texts={details.thinkers} />;
    case 'order':
      return <OrderGame {...shared} />;
    case 'quiz':
      return <QuizGame {...shared} details={details} />;
    case 'quick-fire':
      return <QuickFireGame {...shared} index={index} />;
    case 'guessr':
      return <GuessrGame {...shared} outline={outline} />;
    case 'connection':
      return <ConnectionGame {...shared} texts={details.edges} />;
  }
}
