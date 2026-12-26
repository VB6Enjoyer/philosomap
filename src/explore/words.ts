/** Text as the search compares it. */

/** Runs of anything but letters and digits: spaces, hyphens, periods, commas. */
const WORD_SEPARATOR = /[^\p{L}\p{N}]+/u;

/**
 * Lowercases and strips accents and breathing marks, so "Diogenes Laertius"
 * finds "Diogenes Laërtius" and "διογενης" finds "Διογένης".
 */
export function normalizeForSearch(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('ς', 'σ').trim();
}

export function splitWords(text: string): string[] {
  return text.split(WORD_SEPARATOR).filter(Boolean);
}
