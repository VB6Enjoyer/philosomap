/** Which thinker a typed name means, as people write names: a surname is enough, and a slip is forgiven. */
import type { MapThinker } from '../../data/schema.ts';
import { normalizeForSearch, splitWords } from '../../explore/words.ts';

type Named = Pick<MapThinker, 'id' | 'name' | 'alt_names' | 'tier'>;

/** Shorter endings of names are too common to go by: "Xi" is no way to name Zhu Xi. */
const MIN_ENDING = 3;
/** What follows says where someone was from or what they were: "Diogenes of Sinope" is Diogenes. */
const EPITHET_WORDS = new Set(['of', 'the']);
/** Names of so many letters may have as many wrong ones. */
const SLIPS_FORGIVEN = [
  { minLength: 9, slips: 2 },
  { minLength: 5, slips: 1 },
];

export interface NameBook {
  /** Everyone each way of writing a name can mean, the best known first. */
  meanings: ReadonlyMap<string, readonly string[]>;
}

export function nameBook(thinkers: readonly Named[]): NameBook {
  const meanings = new Map<string, string[]>();
  for (const { id, name, alt_names } of thinkers.toSorted(
    (left, right) => left.tier - right.tier,
  )) {
    for (const written of new Set([name, ...alt_names].flatMap(waysToWrite))) {
      const ids = meanings.get(written) ?? [];
      ids.push(id);
      meanings.set(written, ids);
    }
  }
  return { meanings };
}

/**
 * The thinker a player means: one of `wanted` if the name can be theirs, or
 * else anyone it fits. A slip only counts when the name is nobody's as it
 * stands, so that Moses is not taken for Mises.
 */
export function whoIsNamed(
  { meanings }: NameBook,
  typed: string,
  wanted: ReadonlySet<string>,
): string | null {
  const written = plain(typed);
  const exact = meanings.get(written);
  if (exact) return exact.find((id) => wanted.has(id)) ?? exact[0]!;
  const slips = SLIPS_FORGIVEN.find(({ minLength }) => written.length >= minLength)?.slips ?? 0;
  const near = [...meanings]
    .filter(([name]) => Math.abs(name.length - written.length) <= slips)
    .map(([name, ids]) => ({ ids, distance: editDistance(name, written) }))
    .filter(({ distance }) => distance <= slips)
    .sort((left, right) => left.distance - right.distance)
    .flatMap(({ ids }) => ids);
  return near.find((id) => wanted.has(id)) ?? near[0] ?? null;
}

/** "Simone de Beauvoir", "de Beauvoir" and "Beauvoir"; "Diogenes of Sinope" and "Diogenes". */
function waysToWrite(name: string): string[] {
  const words = splitWords(normalizeForSearch(name));
  const epithet = words.findIndex((word, index) => index > 0 && EPITHET_WORDS.has(word));
  const own = epithet > 0 ? words.slice(0, epithet) : words;
  const endings = own
    .map((_word, start) => own.slice(start).join(' '))
    .filter(({ length }) => length >= MIN_ENDING);
  return [words.join(' '), ...endings];
}

function plain(text: string): string {
  return splitWords(normalizeForSearch(text)).join(' ');
}

/** Letters to add, drop or change to turn one text into the other (Levenshtein). */
function editDistance(one: string, other: string): number {
  let previous = Array.from({ length: other.length + 1 }, (_, index) => index);
  for (let row = 1; row <= one.length; row++) {
    const current = [row];
    for (let column = 1; column <= other.length; column++) {
      const change = one[row - 1] === other[column - 1] ? 0 : 1;
      current.push(
        Math.min(previous[column]! + 1, current[column - 1]! + 1, previous[column - 1]! + change),
      );
    }
    previous = current;
  }
  return previous.at(-1)!;
}
