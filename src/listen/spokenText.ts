/** What is read aloud of an entry, in pieces a browser reads without stopping short. */

export interface SpokenEntry {
  name: string;
  summary: string;
  keyIdeas: readonly { title: string; text: string }[];
}

/**
 * Longest piece read in one go, about twelve seconds: Chrome falls silent some
 * fifteen seconds into a piece when the voice comes from a server.
 */
const MAX_PIECE_LENGTH = 180;

const SENTENCES = new Intl.Segmenter('en', { granularity: 'sentence' });

/** The entry's name, summary and key ideas, ready to be read one piece after another. */
export function spokenPieces({ name, summary, keyIdeas }: SpokenEntry): string[] {
  const ideas = keyIdeas.flatMap(({ title, text }) => [`${title}.`, ...piecesOf(text)]);
  return [`${name}.`, ...piecesOf(summary), ...(ideas.length > 0 ? ['Key ideas.', ...ideas] : [])];
}

/** Splits text between sentences and, in sentences that are too long, between words. */
export function piecesOf(text: string): string[] {
  const sentences = [...SENTENCES.segment(text)].map(({ segment }) => segment.trim());
  return sentences.filter(Boolean).flatMap((sentence) => {
    const pieces: string[] = [];
    let piece = '';
    for (const word of sentence.split(/\s+/)) {
      if (piece !== '' && piece.length + 1 + word.length > MAX_PIECE_LENGTH) {
        pieces.push(piece);
        piece = '';
      }
      piece = piece === '' ? word : `${piece} ${word}`;
    }
    return [...pieces, piece];
  });
}
