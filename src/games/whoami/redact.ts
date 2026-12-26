/** Takes a thinker's name out of texts about them, which would give the answer away. */
import type { MapThinker } from '../../data/schema.ts';
import { normalizeForSearch } from '../../explore/words.ts';

const STAND_IN = '[name]';
const WORD_PATTERN = /[\p{L}\p{M}]+/gu;
/** Parts of names that say nothing of whose they are, however they are written. */
const COMMON_PARTS = new Set(['the', 'of', 'and', 'saint', 'st', 'pope', 'king', 'emperor', 'sir']);
/** Names this long lose their ending, so that Aristotle also covers "Aristotelian". */
const MIN_LONG_NAME = 7;
const ENDING_LENGTH = 2;
/** Names shorter than this only count as whole words: "Li" is no part of "Liberty". */
const MIN_STEM = 4;

/** A text with the words of the thinker's name, and words made from it, replaced. */
export function withoutName(
  text: string,
  { name, alt_names }: Pick<MapThinker, 'name' | 'alt_names'>,
): string {
  const parts = nameParts([name, ...alt_names]);
  return text.normalize('NFC').replace(WORD_PATTERN, (word) => {
    // Names are capitalized: Thomas More has nothing to do with "more".
    if (word[0] === word[0]!.toLowerCase()) return word;
    const written = normalizeForSearch(word);
    const isName = parts.some((part) =>
      part.length < MIN_STEM ? written === part : written.startsWith(part),
    );
    return isName ? STAND_IN : word;
  });
}

export function namesThinker(
  text: string,
  thinker: Pick<MapThinker, 'name' | 'alt_names'>,
): boolean {
  return withoutName(text, thinker) !== text.normalize('NFC');
}

function nameParts(names: readonly string[]): string[] {
  const words = names.flatMap((name) => name.normalize('NFC').match(WORD_PATTERN) ?? []);
  return words
    .filter((word) => word.length > 1 && word[0] !== word[0]!.toLowerCase())
    .map(normalizeForSearch)
    .filter((word) => !COMMON_PARTS.has(word))
    .map((word) => (word.length < MIN_LONG_NAME ? word : word.slice(0, -ENDING_LENGTH)));
}
