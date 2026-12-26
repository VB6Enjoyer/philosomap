import { useMemo, useState, type ReactNode } from 'react';
import type { GraphIndex } from '../../data/graphIndex.ts';
import type { Coordinates } from '../../data/schema.ts';
import { formatLifespan } from '../../format/dates.ts';
import { challengeHash, type Challenge } from '../challenge.ts';
import { seededRandom } from '../random.ts';
import { countOf, type GameResult } from '../result.ts';
import { Rounds } from '../Rounds.tsx';
import { ThinkerCard } from '../ThinkerCard.tsx';
import { distanceKm, formatKm, guessPoints, pickBirthplaces, type Birthplace } from './guessr.ts';
import { guessrResult, placeText } from './guessrResult.ts';
import type { WorldOutline } from './outline.ts';
import { WorldMap } from './WorldMap.tsx';

interface GuessrGameProps {
  world: GraphIndex;
  outline: WorldOutline;
  challenge: Challenge;
  onFinish: (result: GameResult) => void;
}

export function GuessrGame({ world, outline, challenge, onFinish }: GuessrGameProps) {
  const birthplaces = useMemo(
    () => pickBirthplaces(world, seededRandom(challengeHash(challenge))),
    [world, challenge],
  );
  return (
    <Rounds<Birthplace, Coordinates>
      questions={birthplaces}
      noun="Thinker"
      pointsOf={guessPoints}
      ask={({ thinkerId }, onAnswer) => (
        <Pinning
          outline={outline}
          card={
            <ThinkerCard world={world} thinker={world.thinkers.get(thinkerId)!} hasDates={false} />
          }
          onAnswer={onAnswer}
        />
      )}
      verdict={(birthplace, pin) =>
        `${formatKm(distanceKm(birthplace.coordinates, pin))} away: ${countOf(guessPoints(birthplace, pin), 'point')}`
      }
      review={(birthplace, pin) => {
        const thinker = world.thinkers.get(birthplace.thinkerId)!;
        const { place, coordinates } = birthplace;
        return (
          <>
            <WorldMap outline={outline} pin={pin} answer={{ coordinates, name: place }} />
            <p>
              <strong>{thinker.name}</strong> ({formatLifespan(thinker) ?? 'dates unknown'}) was
              born in {placeText(birthplace)}.
            </p>
          </>
        );
      }}
      onFinish={(pins) => onFinish(guessrResult(world, birthplaces, pins))}
    />
  );
}

interface PinningProps {
  outline: WorldOutline;
  card: ReactNode;
  onAnswer: (pin: Coordinates) => void;
}

function Pinning({ outline, card, onAnswer }: PinningProps) {
  const [pin, setPin] = useState<Coordinates | null>(null);
  return (
    <>
      {card}
      <p>Where were they born? Put a pin on the map.</p>
      <WorldMap outline={outline} pin={pin} onPin={setPin} />
      <div className="game-actions">
        <button
          type="button"
          className="game-button game-button-main"
          disabled={!pin}
          onClick={() => pin && onAnswer(pin)}
        >
          Guess here
        </button>
      </div>
    </>
  );
}
