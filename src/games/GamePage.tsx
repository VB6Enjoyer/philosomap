import { useEffect, useMemo, useState } from 'react';
import type { GraphIndex } from '../data/graphIndex.ts';
import type { Details } from '../data/schema.ts';
import { dayOf, type Challenge } from './challenge.ts';
import { ConnectGame } from './connect/ConnectGame.tsx';
import { loadDetails, loadIndex } from './gameData.ts';
import { GAME_INFO, challengeLabel } from './gameInfo.ts';
import { PageHeading } from './PageHeading.tsx';
import { playerScores } from './playerScores.ts';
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

interface GameData {
  index: GraphIndex;
  /** Only for games that ask about what the texts say. */
  details: Details | null;
}

type LoadState =
  { status: 'loading' } | { status: 'failed' } | { status: 'loaded'; data: GameData };

function LoadedGame({ challenge }: { challenge: Challenge }) {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [result, setResult] = useState<GameResult | null>(null);
  const needsTexts = challenge.game === 'who-am-i';

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadIndex(), needsTexts ? loadDetails() : null]).then(
      ([index, details]) => {
        if (!cancelled) setState({ status: 'loaded', data: { index, details } });
      },
      (error: unknown) => {
        console.error('Could not load the game:', error);
        if (!cancelled) setState({ status: 'failed' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [needsTexts]);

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
        playerScores.record(challenge, finished.points, dayOf(new Date()));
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

function Game({ challenge, data: { index, details }, onFinish }: GameProps) {
  const world = useMemo(() => gameWorld(index, challenge.difficulty), [index, challenge]);
  if (challenge.game === 'connect') {
    return <ConnectGame world={world} challenge={challenge} onFinish={onFinish} />;
  }
  return (
    <WhoAmIGame
      world={world}
      texts={details?.thinkers ?? {}}
      challenge={challenge}
      onFinish={onFinish}
    />
  );
}
