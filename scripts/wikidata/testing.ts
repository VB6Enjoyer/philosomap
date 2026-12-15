/** Builders for Wikidata entities in tests, shaped like Special:EntityData's JSON. */
import { entitySchema, type WikidataEntity } from './entity.ts';

type Rank = 'preferred' | 'normal' | 'deprecated';

export function item(id: string) {
  return { type: 'wikibase-entityid', value: { 'entity-type': 'item', id } };
}

export function time(value: string, precision = 9) {
  return { type: 'time', value: { time: `${value}-00-00T00:00:00Z`, precision } };
}

export function text(value: string) {
  return { type: 'monolingualtext', value: { text: value, language: 'grc' } };
}

export function statement(
  datavalue: { type: string; value: unknown },
  { rank = 'normal', qualifiers }: { rank?: Rank; qualifiers?: Record<string, unknown[]> } = {},
) {
  return {
    mainsnak: { snaktype: 'value', datavalue },
    rank,
    ...(qualifiers && {
      qualifiers: Object.fromEntries(
        Object.entries(qualifiers).map(([property, values]) => [
          property,
          values.map((datavalue) => ({ snaktype: 'value', datavalue })),
        ]),
      ),
    }),
  };
}

export function makeEntity({
  id = 'Q868',
  name = 'Aristotle',
  aliases = [] as string[],
  claims = {} as Record<string, unknown[]>,
} = {}): WikidataEntity {
  return entitySchema.parse({
    id,
    labels: { en: { language: 'en', value: name } },
    aliases: { en: aliases.map((alias) => ({ language: 'en', value: alias })) },
    claims,
  });
}
