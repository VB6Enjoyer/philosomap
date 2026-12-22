/**
 * Turns a Wikidata entity into a draft thinker file. Everything Wikidata cannot
 * tell us (summary, sources, how certain a relation is) is left as a TODO
 * placeholder, and `status: draft` keeps the file off the map until a person
 * has reviewed it. Wikidata is CC0, so its facts may be copied; its
 * descriptions are not used, so that summaries stay in our own words.
 */
import { Document, isCollection } from 'yaml';
import { PLACEHOLDER } from '../../src/data/integrity.ts';
import type {
  Field,
  HistoricalDate,
  Relation,
  Thinker,
  ThinkerKind,
} from '../../src/data/schema.ts';
import { estimatedBirthYear } from '../../src/map/timeline.ts';
import {
  aliases,
  firstMonolingualText,
  historicalDate,
  itemIds,
  label,
  PROPERTY,
  type WikidataEntity,
} from './entity.ts';

export interface DraftInput {
  entity: WikidataEntity;
  id: string;
  era: string;
  tier: number;
  birthplace?: { name: string; country?: string };
  /** Thinker ID for each Wikidata item already in the dataset. */
  thinkerIdsByItem: ReadonlyMap<string, string>;
  /** English names of other items the entity points to, for the comments. */
  itemLabels: ReadonlyMap<string, string>;
  /** ISO date of the import, recorded in the header comment. */
  importedOn: string;
}

export interface Draft {
  thinker: Thinker;
  /** Header comment lines, without the leading `#`. */
  comments: string[];
}

/**
 * Occupations that decide `kind`, most telling first: a philosopher who was
 * also a poet is filed as a philosopher. Popes and prophets come before
 * philosophers, since that office is what they are known for; rabbis, imams
 * and other religious leaders come after theologians, so a rabbi who wrote
 * philosophy, like Maimonides, stays a philosopher. Item IDs checked against
 * Wikidata.
 */
const KIND_BY_OCCUPATION: readonly [ThinkerKind, readonly string[]][] = [
  // pope, prophet
  ['religious-leader', ['Q19546', 'Q42857']],
  ['philosopher', ['Q4964182']],
  ['mathematician', ['Q170790']],
  ['economist', ['Q188094']],
  // psychologist, psychoanalyst, psychiatrist
  ['psychologist', ['Q212980', 'Q3410028', 'Q211346']],
  ['theologian', ['Q1234713']],
  // religious leader, rabbi, imam
  ['religious-leader', ['Q15995642', 'Q133485', 'Q125482']],
  ['sociologist', ['Q2306091']],
  // scientist, physicist, astronomer, chemist, biologist, physician, engineer
  ['scientist', ['Q901', 'Q169470', 'Q11063', 'Q593644', 'Q864503', 'Q39631', 'Q81096']],
  // entrepreneur, businessperson
  ['entrepreneur', ['Q131524', 'Q43845']],
  // writer, poet, novelist, essayist, playwright, literary critic
  ['writer', ['Q36180', 'Q49757', 'Q6625963', 'Q11774202', 'Q214917', 'Q4263842']],
  // statesperson, politician
  ['statesman', ['Q372436', 'Q82955']],
  // painter, sculptor, architect, film director
  ['artist', ['Q1028181', 'Q1281618', 'Q42973', 'Q2526255']],
  // composer, musician, singer
  ['musician', ['Q36834', 'Q639669', 'Q177220']],
];

/** "Field of work" items we have a field for. Item IDs checked against Wikidata. */
const FIELD_BY_ITEM: ReadonlyMap<string, Field> = new Map([
  ['Q35277', 'metaphysics'],
  ['Q9471', 'epistemology'],
  ['Q8078', 'logic'],
  ['Q9465', 'ethics'],
  ['Q179805', 'politics'], // political philosophy
  ['Q7163', 'politics'],
  ['Q35986', 'aesthetics'],
  ['Q81009', 'rhetoric'],
  ['Q269323', 'natural-philosophy'],
  ['Q59115', 'philosophy-of-science'],
  ['Q395', 'mathematics'],
  ['Q8134', 'economics'],
  ['Q7748', 'law'],
  ['Q9418', 'psychology'],
  ['Q8242', 'literature'],
  ['Q309', 'history'],
]);

const MAX_ALT_NAMES = 5;

/** Wikidata relations recorded on the imported thinker's own side. */
const OWN_RELATIONS: readonly { property: string; type: Relation['type']; wording: string }[] = [
  { property: PROPERTY.studentOf, type: 'studied_under', wording: 'student of' },
  { property: PROPERTY.influencedBy, type: 'influenced_by', wording: 'influenced by' },
];

export function buildDraft(input: DraftInput): Draft {
  const { entity } = input;
  const name = label(entity);
  if (!name) throw new Error(`${entity.id} has no English label; pass a name by hand instead.`);

  const comments = [
    `Draft imported from Wikidata ${entity.id} on ${input.importedOn}; hidden from the map until reviewed.`,
    'Review it with the checklist in CONTRIBUTING.md ("Reviewing a draft"), then delete `status: draft`.',
  ];
  const kind = kindFromOccupations(itemIds(entity, PROPERTY.occupation));
  if (!kind) comments.push('No known occupation on Wikidata: `kind` defaults to philosopher.');

  const relations: Relation[] = [];
  for (const { property, type, wording } of OWN_RELATIONS) {
    const targets = itemIds(entity, property);
    const known = targets.filter((item) => input.thinkerIdsByItem.has(item));
    for (const item of known) {
      relations.push(
        placeholderRelation(
          type,
          input.thinkerIdsByItem.get(item) as string,
          entity.id,
          property,
          wording,
        ),
      );
    }
    const unknown = targets.filter((item) => !input.thinkerIdsByItem.has(item));
    if (unknown.length > 0) {
      comments.push(
        '',
        `Wikidata also says "${wording}" these people, who are not in the dataset yet:`,
      );
      comments.push(...unknown.map((item) => `  - ${describeItem(item, input.itemLabels)}`));
    }
  }
  comments.push(...studentComments(input));

  const born = historicalDate(entity, PROPERTY.dateOfBirth);
  const died = historicalDate(entity, PROPERTY.dateOfDeath);
  const floruit = born || died ? undefined : historicalDate(entity, PROPERTY.floruit);
  const fields = [
    ...new Set(
      itemIds(entity, PROPERTY.fieldOfWork).flatMap((item) => FIELD_BY_ITEM.get(item) ?? []),
    ),
  ];

  const thinker: Thinker = {
    id: input.id,
    status: 'draft',
    name,
    ...optional('native_name', firstMonolingualText(entity, PROPERTY.nativeName)),
    alt_names: aliases(entity)
      .filter((alias) => alias !== name)
      .slice(0, MAX_ALT_NAMES),
    kind: kind ?? 'philosopher',
    tier: input.tier,
    ...optional('born', born),
    ...optional('died', died),
    ...optional('floruit', floruit),
    ...optional(
      'origin',
      input.birthplace && {
        place: input.birthplace.name,
        ...optional('modern_country', input.birthplace.country),
      },
    ),
    eras: [input.era],
    schools: [],
    fields,
    wikidata: entity.id,
    summary: `${PLACEHOLDER}: two or three sentences in your own words; do not copy Wikipedia.`,
    key_ideas: [],
    works: [],
    relations,
  };
  return { thinker, comments };
}

/** The draft as YAML, laid out like the hand-written files. */
export function renderDraft({ thinker, comments }: Draft): string {
  const document = new Document(thinker);
  for (const key of [
    'alt_names',
    'born',
    'died',
    'floruit',
    'origin',
    'eras',
    'schools',
    'fields',
  ]) {
    const node = document.get(key, true);
    if (isCollection(node)) node.flow = true;
  }
  document.commentBefore = comments.map((line) => (line ? ` ${line}` : '')).join('\n');
  return document.toString({ lineWidth: 100 });
}

/**
 * The era of the thinker born closest in time, as a starting point for the
 * reviewer. Undefined when the new thinker or everyone else lacks dates.
 */
export function guessEra(
  dates: { born?: HistoricalDate; died?: HistoricalDate; floruit?: HistoricalDate },
  thinkers: readonly Pick<Thinker, 'born' | 'died' | 'floruit' | 'eras'>[],
): string | undefined {
  const year = estimatedBirthYear(dates);
  if (year === undefined) return undefined;
  let best: { era: string; distance: number } | undefined;
  for (const thinker of thinkers) {
    const theirs = estimatedBirthYear(thinker);
    const era = thinker.eras[0];
    if (theirs === undefined || !era) continue;
    const distance = Math.abs(theirs - year);
    if (!best || distance < best.distance) best = { era, distance };
  }
  return best?.era;
}

/** A URL-safe ID from a name: "Zeno of Citium" → "zeno-of-citium". */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function kindFromOccupations(occupations: readonly string[]): ThinkerKind | undefined {
  return KIND_BY_OCCUPATION.find(([, items]) =>
    items.some((item) => occupations.includes(item)),
  )?.[0];
}

function placeholderRelation(
  type: Relation['type'],
  target: string,
  entityId: string,
  property: string,
  wording: string,
): Relation {
  return {
    type,
    target,
    // Wikidata says nothing about certainty; the reviewer must choose.
    confidence: 'scholarly',
    note: `${PLACEHOLDER}: describe the link and set the confidence. Wikidata lists it (${entityId} ${property}, "${wording}").`,
    sources: [`${PLACEHOLDER}: cite a primary or scholarly source`],
  };
}

/**
 * "Student" claims belong in each student's file (as `studied_under`), which the
 * importer does not edit; it lists them instead.
 */
function studentComments(input: DraftInput): string[] {
  const students = itemIds(input.entity, PROPERTY.student);
  if (students.length === 0) return [];
  return [
    '',
    `Wikidata lists these students. To keep the link, add \`studied_under: ${input.id}\` to each student's file:`,
    ...students.map((item) => {
      const id = input.thinkerIdsByItem.get(item);
      return id
        ? `  - data/thinkers/${id}.yaml`
        : `  - ${describeItem(item, input.itemLabels)}, not in the dataset yet`;
    }),
  ];
}

function describeItem(item: string, labels: ReadonlyMap<string, string>): string {
  const name = labels.get(item);
  return name ? `${name} (${item})` : item;
}

/** `{ key: value }` when the value is defined, `{}` otherwise, so absent fields stay out of the file. */
function optional<Key extends string, Value>(
  key: Key,
  value: Value | undefined,
): { [K in Key]?: Value } {
  return value === undefined ? {} : ({ [key]: value } as { [K in Key]: Value });
}
