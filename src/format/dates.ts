import type { HistoricalDate, Thinker } from '../data/schema.ts';

/** Before this year, CE dates get an explicit "CE" so they are not mistaken for BCE. */
const FIRST_YEAR_WITHOUT_ERA_LABEL = 1000;

/** "c. 428 BCE", "354 CE", "1899". */
export function formatDate(date: HistoricalDate): string {
  return `${formatNumber(date)}${eraSuffix(date.year)}`;
}

/**
 * The thinker's dates as one line: "c. 428 – c. 348 BCE", "4 BCE – 65 CE",
 * "fl. c. 441 BCE", "born 1966". Returns undefined when no date is known.
 */
export function formatLifespan(
  thinker: Pick<Thinker, 'born' | 'died' | 'floruit'>,
): string | undefined {
  const { born, died, floruit } = thinker;
  if (born && died) return formatRange(born, died);
  if (born) return `born ${formatDate(born)}`;
  if (died) return `died ${formatDate(died)}`;
  if (floruit) return `fl. ${formatDate(floruit)}`;
  return undefined;
}

function formatRange(start: HistoricalDate, end: HistoricalDate): string {
  const sameEra = start.year < 0 === end.year < 0;
  if (!sameEra) return `${formatDate(start)} – ${formatDate(end)}`;
  return `${formatNumber(start)} – ${formatNumber(end)}${eraSuffix(end.year)}`;
}

function formatNumber({ year, circa }: HistoricalDate): string {
  return `${circa ? 'c. ' : ''}${Math.abs(year)}`;
}

function eraSuffix(year: number): string {
  if (year < 0) return ' BCE';
  return year < FIRST_YEAR_WITHOUT_ERA_LABEL ? ' CE' : '';
}
