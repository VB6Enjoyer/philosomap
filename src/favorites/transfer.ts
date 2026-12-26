/** Takes favorites out of this browser and into another: as a file, a link or a sentence. */
import { entryIds } from '../storedState.ts';
import type { NamedEntry } from '../namedEntry.ts';
import type { EntityKind } from '../route.ts';

export const FAVORITES_FILE_NAME = 'philosomap-favorites.json';
/** Far more than the file of someone who starred every entry; anything larger is something else. */
export const MAX_FAVORITES_FILE_BYTES = 1_000_000;

/** Tells the file apart from other JSON. */
const FILE_FORMAT = 'philosomap-favorites';
const FILE_VERSION = 1;

/** The contents of a file with these entries, to be read by `readFavoritesFile`. */
export function favoritesFile(ids: readonly string[]): string {
  return `${JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, favorites: ids }, null, 2)}\n`;
}

/**
 * The IDs in a file, without anything that is not one.
 *
 * @throws Error saying, for the reader, why the file cannot be used.
 */
export function readFavoritesFile(contents: string): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(contents);
  } catch {
    throw new Error('That file is damaged, or is not a favorites file.');
  }
  const { format, version, favorites } = (parsed ?? {}) as Record<string, unknown>;
  if (format !== FILE_FORMAT || !Array.isArray(favorites)) {
    throw new Error('That is not a favorites file from Philosomap.');
  }
  if (version !== FILE_VERSION) {
    throw new Error(
      'That favorites file comes from a newer Philosomap. Reload the page and retry.',
    );
  }
  return entryIds(favorites);
}

const LINK_PARAM = 'favorites';
const LINK_SEPARATOR = ',';

/**
 * A link that offers these entries to whoever opens it. They are in the hash,
 * which browsers do not send to the server.
 *
 * @param site Address of the map.
 */
export function favoritesLink(ids: readonly string[], site: string): string {
  return `${new URL('/', site).href}#/?${LINK_PARAM}=${ids.join(LINK_SEPARATOR)}`;
}

/** The IDs a `favoritesLink` carries, from the address's hash; none for any other link. */
export function linkedFavorites(hash: string): string[] {
  const query = hash.slice(hash.indexOf('?') + 1);
  return entryIds(new URLSearchParams(query).get(LINK_PARAM)?.split(LINK_SEPARATOR));
}

const KINDS: readonly { kind: EntityKind; one: string; several: string }[] = [
  { kind: 'thinker', one: 'thinker', several: 'thinkers' },
  { kind: 'school', one: 'school', several: 'schools' },
  { kind: 'concept', one: 'concept', several: 'concepts' },
];
const LIST = new Intl.ListFormat('en-GB', { type: 'conjunction' });

/** Favorites in words, such as "My favorite thinkers are Immanuel Kant, Aristotle and Karl Marx." */
export function favoritesSentence(entries: readonly NamedEntry[]): string {
  return KINDS.flatMap(({ kind, one, several }) => {
    const names = entries.filter((entry) => entry.kind === kind).map(({ name }) => name);
    if (names.length === 0) return [];
    const subject = names.length === 1 ? `${one} is` : `${several} are`;
    // Names such as "Hippolytus Jr." bring the full stop themselves.
    return `My favorite ${subject} ${LIST.format(names)}.`.replace(/\.\.$/, '.');
  }).join(' ');
}

export interface Addition {
  added: number;
  /** Those that were favorites before. */
  already: number;
  /** Those that are not on the map, or no longer. */
  unknown: number;
}

/** What came of adding favorites, in words. */
export function additionSummary({ added, already, unknown }: Addition): string {
  if (added + already + unknown === 0) return 'There are no favorites in that file.';
  const parts = [added === 1 ? 'Added 1 favorite.' : `Added ${added} favorites.`];
  if (already > 0) parts.push(`You already had ${already}.`);
  if (unknown > 0) parts.push(`${unknown} ${unknown === 1 ? 'is' : 'are'} no longer on the map.`);
  return parts.join(' ');
}
