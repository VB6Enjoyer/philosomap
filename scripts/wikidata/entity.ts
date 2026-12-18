/**
 * Reading the parts of a Wikidata entity that the importer uses, from the JSON
 * served by `Special:EntityData/<Q-id>.json`. See
 * https://www.wikidata.org/wiki/Help:Wikidata_datamodel for the model.
 */
import { z } from 'zod';
import type { HistoricalDate } from '../../src/data/schema.ts';

const snakSchema = z.object({
  snaktype: z.enum(['value', 'somevalue', 'novalue']),
  datavalue: z.object({ type: z.string(), value: z.unknown() }).optional(),
});

const statementSchema = z.object({
  mainsnak: snakSchema,
  rank: z.enum(['preferred', 'normal', 'deprecated']),
  qualifiers: z.record(z.string(), z.array(snakSchema)).optional(),
});

const textSchema = z.object({ value: z.string() });

export const entitySchema = z.object({
  id: z.string().regex(/^Q\d+$/),
  labels: z.record(z.string(), textSchema).default({}),
  aliases: z.record(z.string(), z.array(textSchema)).default({}),
  claims: z.record(z.string(), z.array(statementSchema)).default({}),
});

/** The response of `Special:EntityData/<Q-id>.json`. */
export const entityDataSchema = z.object({
  entities: z.record(z.string(), entitySchema),
});

export type WikidataEntity = z.infer<typeof entitySchema>;
type Statement = z.infer<typeof statementSchema>;

const LANGUAGE = 'en';

/** Wikidata properties the importer reads. */
export const PROPERTY = {
  dateOfBirth: 'P569',
  dateOfDeath: 'P570',
  floruit: 'P1317',
  placeOfBirth: 'P19',
  coordinates: 'P625',
  /** The administrative area a place lies in, such as a district's city. */
  locatedIn: 'P131',
  country: 'P17',
  image: 'P18',
  nativeName: 'P1559',
  occupation: 'P106',
  fieldOfWork: 'P101',
  influencedBy: 'P737',
  studentOf: 'P1066',
  student: 'P802',
  /** Qualifier such as "circa" or "disputed" on a date. */
  sourcingCircumstances: 'P1480',
} as const;

/** Wikidata time precision: 9 = year, 8 = decade, 7 = century. */
const PRECISION_YEAR = 9;
const PRECISION_CENTURY = 7;

const timeValueSchema = z.object({ time: z.string(), precision: z.number() });
const itemValueSchema = z.object({ id: z.string().regex(/^Q\d+$/) });
const monolingualSchema = z.object({ text: z.string() });

export function label(entity: WikidataEntity): string | undefined {
  return entity.labels[LANGUAGE]?.value;
}

export function aliases(entity: WikidataEntity): string[] {
  return (entity.aliases[LANGUAGE] ?? []).map((alias) => alias.value);
}

/**
 * Statements that carry a value, keeping only the preferred ones when any
 * statement is preferred, as Wikidata's own "best rank" rule does.
 */
export function bestStatements(entity: WikidataEntity, property: string): Statement[] {
  const withValue = (entity.claims[property] ?? []).filter(
    (statement) => statement.mainsnak.snaktype === 'value' && statement.rank !== 'deprecated',
  );
  const preferred = withValue.filter((statement) => statement.rank === 'preferred');
  return preferred.length > 0 ? preferred : withValue;
}

/** Q-IDs of the items a property points to, in order, without repeats. */
export function itemIds(entity: WikidataEntity, property: string): string[] {
  const ids = bestStatements(entity, property).flatMap((statement) => {
    const parsed = itemValueSchema.safeParse(statement.mainsnak.datavalue?.value);
    return parsed.success ? [parsed.data.id] : [];
  });
  return [...new Set(ids)];
}

export function firstString(entity: WikidataEntity, property: string): string | undefined {
  const value = bestStatements(entity, property)[0]?.mainsnak.datavalue?.value;
  return typeof value === 'string' ? value : undefined;
}

export function firstMonolingualText(entity: WikidataEntity, property: string): string | undefined {
  const parsed = monolingualSchema.safeParse(
    bestStatements(entity, property)[0]?.mainsnak.datavalue?.value,
  );
  return parsed.success ? parsed.data.text : undefined;
}

/**
 * The date a property holds, marked `circa` when Wikidata is vague about it
 * (coarser than a year, qualified as circa or disputed, or several competing
 * values). Undefined when absent or vaguer than a century.
 */
export function historicalDate(
  entity: WikidataEntity,
  property: string,
): HistoricalDate | undefined {
  const dates = bestStatements(entity, property).flatMap((statement) => {
    const parsed = timeValueSchema.safeParse(statement.mainsnak.datavalue?.value);
    if (!parsed.success || parsed.data.precision < PRECISION_CENTURY) return [];
    const year = parseYear(parsed.data.time);
    if (year === undefined) return [];
    const qualified = (statement.qualifiers?.[PROPERTY.sourcingCircumstances] ?? []).length > 0;
    return [{ year, vague: parsed.data.precision < PRECISION_YEAR || qualified }];
  });
  const first = dates[0];
  if (!first) return undefined;
  const competing = dates.some((date) => date.year !== first.year);
  return first.vague || competing ? { year: first.year, circa: true } : { year: first.year };
}

/**
 * Wikidata writes years like ISO 8601 but with historical numbering: there is
 * no year 0 and 384 BCE is "-0384", the same convention as our data.
 */
export function parseYear(time: string): number | undefined {
  const match = /^([+-])(\d+)-/.exec(time);
  if (!match) return undefined;
  const year = Number(match[2]) * (match[1] === '-' ? -1 : 1);
  return year === 0 ? undefined : year;
}
