/** Reads given and family names out of thinkers' names, for the Stats page's counts. */
import { countryOf } from '../../src/data/country.ts';
import type { MapThinker } from '../../src/data/schema.ts';

/** What the name parts are read from. */
type Named = Pick<MapThinker, 'name' | 'kind' | 'eras' | 'origin' | 'country'>;

/** Words before a name that are not part of it. */
const TITLES: ReadonlySet<string> = new Set([
  'Dr.',
  'Duke',
  'Emperor',
  'Empress',
  'Father',
  'Guru',
  'Imam',
  'King',
  'Lady',
  'Lord',
  'Mother',
  'Pope',
  'Prince',
  'Princess',
  'Queen',
  'Rabbi',
  'Saint',
  'Shah',
  'Shaykh',
  'Sheikh',
  'Sir',
  'Sri',
  'St.',
  'Sultan',
  'Swami',
]);
/** First words that say whose child or parent someone is, not what they were called. */
const KINSHIP_WORDS: ReadonlySet<string> = new Set(['Abu', 'Abū', 'Al', 'Bint', 'Ibn', 'Umm']);
/** Marks a name by place, epithet or parent, whose last word is no family name. */
const BYNAME = /[,(]|\s(of|the|de la|ibn|bin|bint|ben|bar|ab)\s|\sal-/i;
const GENERATION = /\s(Jr\.|Sr\.)$/;
const REGNAL_NUMBER = /\s[IVX]+$/;
const INITIAL = /\./;

const JAPAN = 'Japan';
const FAMILY_NAME_FIRST_COUNTRIES: ReadonlySet<string> = new Set([
  'China',
  'Hong Kong',
  'North Korea',
  'South Korea',
  'Taiwan',
  'Vietnam',
]);
const FAMILY_NAME_FIRST_ERAS: ReadonlySet<string> = new Set([
  'classical-chinese',
  'later-east-asian',
]);

/** Whether a thinker's name is written with the family name first, as in Chinese and Korean. */
export function hasFamilyNameFirst(thinker: Named): boolean {
  const country = countryOf(thinker);
  if (country) return FAMILY_NAME_FIRST_COUNTRIES.has(country);
  return thinker.eras.some((era) => FAMILY_NAME_FIRST_ERAS.has(era));
}

/**
 * The given name: `John` for `John Locke` and `Pope John XXIII`. Undefined for
 * bands, names known only by initials or parentage, and East Asian names,
 * where given names seldom repeat and Japanese ones come in either order.
 */
export function givenName(thinker: Named): string | undefined {
  if (thinker.kind === 'band' || isJapanese(thinker) || hasFamilyNameFirst(thinker)) {
    return undefined;
  }
  const word = thinker.name.split(/\s+/).find((candidate) => !TITLES.has(candidate));
  if (!word || INITIAL.test(word) || KINSHIP_WORDS.has(word)) return undefined;
  return word.replace(/,$/, '');
}

/**
 * The family name: `Locke`, or `Wang` for `Wang Yangming`. Undefined for bands,
 * for people known by one name, a title or an epithet, and for Japanese names,
 * which the data writes in either order.
 */
export function familyName(thinker: Named): string | undefined {
  if (thinker.kind === 'band' || isJapanese(thinker)) return undefined;
  const name = thinker.name.replace(GENERATION, '');
  const words = name.split(/\s+/);
  if (words.length < 2 || TITLES.has(words[0]!) || BYNAME.test(name)) return undefined;
  if (hasFamilyNameFirst(thinker)) return words[0];
  return REGNAL_NUMBER.test(name) ? undefined : words.at(-1);
}

function isJapanese(thinker: Named): boolean {
  return countryOf(thinker) === JAPAN;
}
