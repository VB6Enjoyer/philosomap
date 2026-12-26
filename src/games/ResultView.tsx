import { useState } from 'react';
import type { GraphIndex } from '../data/graphIndex.ts';
import { openPictureChoiceDialog } from '../picture/dialog.ts';
import { siteOrigin } from '../siteOrigin.ts';
import { thinkerPagePath } from '../textPages.ts';
import type { Challenge } from './challenge.ts';
import { loadDetails } from './gameData.ts';
import { GAME_INFO } from './gameInfo.ts';
import { playNew } from './GamesHome.tsx';
import { PageHeading } from './PageHeading.tsx';
import { ThinkerFace } from './ThinkerFace.tsx';
import {
  pointsText,
  resultText,
  withoutAnswers,
  type GameResult,
  type ResultRow,
  type ResultSection,
} from './result.ts';

interface ResultViewProps {
  index: GraphIndex;
  challenge: Challenge;
  result: GameResult;
}

/** How a game went, to look over and to share. */
export function ResultView({ index, challenge, result }: ResultViewProps) {
  const [message, setMessage] = useState('');
  const copy = (shared: GameResult) => {
    navigator.clipboard.writeText(resultText(challenge, shared, siteOrigin())).then(
      () => setMessage('Copied. Paste it wherever you like.'),
      () => setMessage('Your browser did not allow copying.'),
    );
  };
  return (
    <>
      <PageHeading level={2} takesFocus>
        {pointsText(result)}
      </PageHeading>
      <div className="result-sections">
        {result.sections.map((section) => (
          <Section key={section.heading} index={index} section={section} />
        ))}
      </div>
      <div className="game-actions">
        <button
          type="button"
          className="game-button game-button-main"
          onClick={() => playNew(challenge)}
        >
          Play again
        </button>
        <a className="game-button" href="#/">
          All games
        </a>
      </div>
      <h2>Share</h2>
      <p>
        Your score comes with a link to this same game. Without the answers, it spoils nothing for
        whoever plays it.
      </p>
      <div className="game-actions">
        <button type="button" className="game-button" onClick={() => copy(withoutAnswers(result))}>
          Copy score
        </button>
        <button type="button" className="game-button" onClick={() => copy(result)}>
          Copy with answers
        </button>
        <button
          type="button"
          className="game-button"
          aria-haspopup="dialog"
          onClick={() => offerPictures(index, challenge, result)}
        >
          Save as image
        </button>
      </div>
      <p role="status">{message}</p>
    </>
  );
}

function Section({ index, section }: { index: GraphIndex; section: ResultSection }) {
  return (
    <section>
      <h3>{section.heading}</h3>
      <ol className="result-rows">
        {section.rows.map((row) => (
          <Row key={row.thinkerId} index={index} row={row} isRoute={section.isRoute} />
        ))}
      </ol>
    </section>
  );
}

function Row({ index, row, isRoute }: { index: GraphIndex; row: ResultRow; isRoute: boolean }) {
  const thinker = row.thinkerId && index.thinkers.get(row.thinkerId);
  const note = row.note && <span className="games-note">{row.note}</span>;
  return (
    <li>
      {thinker && <ThinkerFace index={index} thinker={thinker} />}
      <span>
        {/* In a route the note leads from the thinker above to this one. */}
        {isRoute && note}
        <a href={thinker ? thinkerPagePath(thinker.id) : undefined}>{row.name}</a>
        {!isRoute && note}
      </span>
    </li>
  );
}

function offerPictures(index: GraphIndex, challenge: Challenge, result: GameResult): void {
  const { title } = GAME_INFO[challenge.game];
  const draw = async (shown: GameResult) => {
    const [{ drawResult }, details] = await Promise.all([
      import('./resultPicture.ts'),
      loadDetails(),
    ]);
    return drawResult(index, details, challenge, shown);
  };
  const fileName = `philosomap-${challenge.game}`;
  openPictureChoiceDialog('Save your result as an image', [
    {
      label: 'With answers',
      fileName,
      description: `The result of ${title}, ${pointsText(result)}, with the answers.`,
      draw: () => draw(result),
    },
    {
      label: 'Without answers',
      fileName,
      description: `The result of ${title}, ${pointsText(result)}, without the answers.`,
      draw: () => draw(withoutAnswers(result)),
    },
  ]);
}
