import { useEffect, useSyncExternalStore } from 'react';
import {
  GAMES,
  challengeHash,
  dayOf,
  formatDay,
  newSeed,
  type Challenge,
  type GameId,
} from './challenge.ts';
import { loadIndex } from './gameData.ts';
import { GAME_INFO } from './gameInfo.ts';
import { PageHeading } from './PageHeading.tsx';
import { playerScores } from './playerScores.ts';
import { countOf } from './result.ts';
import { scoresKey, type Scores } from './scores.ts';
import { DIFFICULTIES, DIFFICULTY_RULES, type Difficulty } from './world.ts';

/** The list of games, with the difficulty to play them at and the player's best scores. */
export function GamesHome({ takesFocus }: { takesFocus: boolean }) {
  const scores = useSyncExternalStore(playerScores.subscribe, playerScores.current);
  const { difficulty } = scores;
  // Whoever is here is about to play. The game says so if it cannot be loaded.
  useEffect(() => void loadIndex().catch(() => undefined), []);

  return (
    <>
      <PageHeading takesFocus={takesFocus}>Games</PageHeading>
      <p>
        Test what you know of the map’s thinkers and how they relate. Play as often as you like, or
        take the day’s challenge, which is the same for everyone.
      </p>
      <fieldset className="difficulty">
        <legend>Difficulty</legend>
        <div className="display-values">
          {DIFFICULTIES.map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="difficulty"
                checked={value === difficulty}
                onChange={() => playerScores.chooseDifficulty(value)}
              />
              <span>{DIFFICULTY_RULES[value].label}</span>
            </label>
          ))}
        </div>
        <p role="status">{DIFFICULTY_RULES[difficulty].description}.</p>
      </fieldset>
      {GAMES.map((game) => (
        <GameCard key={game} game={game} difficulty={difficulty} scores={scores} />
      ))}
      <p className="games-note">
        Answers are what the map records, so a connection it lacks counts as none. Scores are saved
        in this browser only.
      </p>
    </>
  );
}

interface GameCardProps {
  game: GameId;
  difficulty: Difficulty;
  scores: Scores;
}

function GameCard({ game, difficulty, scores }: GameCardProps) {
  const { title, rules } = GAME_INFO[game];
  const key = scoresKey(game, difficulty);
  const best = scores.best[key] ?? [];
  const today = dayOf(new Date());
  const daily = scores.daily[key]?.day === today ? scores.daily[key] : null;
  return (
    <section className="game-card">
      <h2>{title}</h2>
      <p>{rules}</p>
      <div className="game-actions">
        <button
          type="button"
          className="game-button game-button-main"
          onClick={() => playNew({ game, difficulty })}
          aria-label={`Play ${title}`}
        >
          Play
        </button>
        <a
          className="game-button"
          href={challengeHash({ game, difficulty, seed: today })}
          aria-label={`Today’s challenge of ${title}`}
        >
          Today’s challenge
        </a>
        {daily && <span className="games-note">Today: {countOf(daily.points, 'point')}</span>}
      </div>
      {best.length > 0 && (
        <details>
          <summary>Best score: {countOf(best[0]!.points, 'point')}</summary>
          <ol>
            {best.map(({ points, day, challenge }) => (
              <li key={challenge}>
                {countOf(points, 'point')}, {formatDay(day)}
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}

/** Goes to a game no one has played. */
export function playNew(kind: Omit<Challenge, 'seed'>): void {
  window.location.hash = challengeHash({ ...kind, seed: newSeed() });
}
