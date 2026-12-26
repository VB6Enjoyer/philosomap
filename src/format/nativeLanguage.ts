/**
 * The language of a name in its native script, so that screen readers read it
 * in that language's voice instead of skipping it or spelling it out.
 */
import { countryOf } from '../data/country.ts';
import type { Thinker } from '../data/schema.ts';

/**
 * Languages by script, the first match winning. Where several share a script,
 * this is the one whose voice reads it best, not a claim about the thinker.
 */
const SCRIPT_LANGUAGES: readonly [RegExp, string][] = [
  [/\p{Script=Hangul}/u, 'ko'],
  [/[\p{Script=Hiragana}\p{Script=Katakana}]/u, 'ja'],
  [/\p{Script=Greek}/u, 'el'],
  [/\p{Script=Hebrew}/u, 'he'],
  [/\p{Script=Devanagari}/u, 'hi'],
  [/\p{Script=Bengali}/u, 'bn'],
  [/\p{Script=Tibetan}/u, 'bo'],
  [/\p{Script=Tamil}/u, 'ta'],
  [/\p{Script=Gurmukhi}/u, 'pa'],
  [/\p{Script=Telugu}/u, 'te'],
  [/\p{Script=Kannada}/u, 'kn'],
  [/\p{Script=Gujarati}/u, 'gu'],
  [/\p{Script=Malayalam}/u, 'ml'],
  [/\p{Script=Oriya}/u, 'or'],
  [/\p{Script=Sinhala}/u, 'si'],
  [/\p{Script=Armenian}/u, 'hy'],
  [/\p{Script=Georgian}/u, 'ka'],
  [/\p{Script=Ethiopic}/u, 'am'],
  [/\p{Script=Myanmar}/u, 'my'],
];

const HAN = /\p{Script=Han}/u;
const HAN_LANGUAGES: Readonly<Record<string, string>> = {
  Japan: 'ja',
  'North Korea': 'ko',
  'South Korea': 'ko',
  Vietnam: 'vi',
};

const ARABIC = /\p{Script=Arabic}/u;
/** Letters, including its own forms of kaf and ya, that Persian and Urdu have and Arabic lacks. */
const PERSIAN_LETTERS = /[پچژگکی]/u;
const URDU_COUNTRIES: ReadonlySet<string> = new Set(['India', 'Pakistan']);

const CYRILLIC = /\p{Script=Cyrillic}/u;
const UKRAINIAN_LETTERS = /[іїєґ]/iu;
const CYRILLIC_LANGUAGES: Readonly<Record<string, string>> = { Bulgaria: 'bg', Serbia: 'sr' };

/** A language tag for the thinker's `native_name`, or undefined for one in Latin letters or none. */
export function nativeLanguage(
  thinker: Pick<Thinker, 'native_name' | 'origin' | 'country'>,
): string | undefined {
  const name = thinker.native_name ?? '';
  const country = countryOf(thinker) ?? '';
  const [, language] = SCRIPT_LANGUAGES.find(([script]) => script.test(name)) ?? [];
  if (language) return language;
  if (HAN.test(name)) return HAN_LANGUAGES[country] ?? 'zh';
  if (ARABIC.test(name)) {
    if (!PERSIAN_LETTERS.test(name)) return 'ar';
    return URDU_COUNTRIES.has(country) ? 'ur' : 'fa';
  }
  if (CYRILLIC.test(name)) {
    return UKRAINIAN_LETTERS.test(name) ? 'uk' : (CYRILLIC_LANGUAGES[country] ?? 'ru');
  }
  return undefined;
}
