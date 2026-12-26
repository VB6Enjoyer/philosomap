import { useEffect, useState, useSyncExternalStore } from 'react';
import { ErrorBoundary } from '../ErrorBoundary.tsx';
import { parseChallenge } from './challenge.ts';
import { GAME_INFO } from './gameInfo.ts';
import { GamePage } from './GamePage.tsx';
import { GamesHome } from './GamesHome.tsx';

const HOME_TITLE = 'Games';

/** The list of games, or the challenge the address names. */
export function GamesApp() {
  const hash = useSyncExternalStore(onHashChange, () => window.location.hash);
  const challenge = parseChallenge(hash);
  const title = challenge ? GAME_INFO[challenge.game].title : HOME_TITLE;
  useEffect(() => {
    document.title = `${title} · Philosomap`;
  }, [title]);
  // The first page shown keeps the focus where the browser put it; later ones take it.
  const [firstHash] = useState(hash);
  const [hasMoved, setHasMoved] = useState(false);
  if (hash !== firstHash && !hasMoved) setHasMoved(true);

  return (
    <ErrorBoundary
      key={hash}
      fallback={
        <p role="alert">
          Something in the game broke. <a href="/games/">Back to the list of games</a>
        </p>
      }
    >
      {challenge ? (
        <GamePage challenge={challenge} takesFocus={hasMoved} />
      ) : (
        <GamesHome takesFocus={hasMoved} />
      )}
    </ErrorBoundary>
  );
}

function onHashChange(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}
