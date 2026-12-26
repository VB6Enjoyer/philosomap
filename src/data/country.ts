/** Which country a thinker belongs to, for the names and counts that depend on it. */
import type { Thinker } from './schema.ts';

/**
 * The country, as it is today, that a thinker was born in or, where that isn't
 * known, their nationality. Undefined when neither is recorded.
 */
export function countryOf({
  origin,
  country,
}: Pick<Thinker, 'origin' | 'country'>): string | undefined {
  return origin?.modern_country ?? country;
}
