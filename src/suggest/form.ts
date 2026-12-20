/**
 * Turns what a reader typed into the suggestion form into the request the
 * suggestion endpoint (`api/suggest.ts`) accepts. Only types come from the
 * server's schema, so zod stays out of the browser app; the endpoint checks
 * everything again.
 */
import type { RelationSuggestion, ThinkerSuggestion } from '../../server/suggest/request.ts';
import type { Confidence, HistoricalDate, RelationType, ThinkerKind } from '../data/schema.ts';

/** Kept in step with LIMITS in server/suggest/request.ts, which a test checks. */
export const FORM_LIMITS = {
  name: 120,
  note: 600,
  source: 300,
  sources: 5,
  summary: 1500,
  credit: 80,
  relations: 5,
} as const;

/** How the form reads each relation, from the side of the thinker who records it. */
export const RELATION_VERBS: Record<RelationType, string> = {
  studied_under: 'studied under',
  influenced_by: 'was influenced by',
  critiqued: 'critiqued',
  collaborated: 'collaborated with',
  debated: 'debated',
};

/** What each confidence level means, as CONTRIBUTING.md defines it. */
export const CONFIDENCE_HINTS: Record<Confidence, string> = {
  documented: 'Attested by the thinkers themselves or reliable contemporary sources',
  traditional: 'Reported by ancient or later tradition, but uncertain',
  scholarly: 'An inference widely accepted by modern scholarship',
  contested: 'Proposed but actively disputed',
};

/** One relation as the form holds it: pickers may be empty and sources are one per line. */
export interface RelationDraft {
  type: RelationType;
  target: string | null;
  confidence: Confidence;
  note: string;
  sources: string;
}

export interface ThinkerDraft {
  name: string;
  nativeName: string;
  kind: ThinkerKind;
  born: string;
  died: string;
  era: string;
  wikidata: string;
  summary: string;
  relations: RelationDraft[];
}

export const EMPTY_RELATION: RelationDraft = {
  type: 'influenced_by',
  target: null,
  confidence: 'documented',
  note: '',
  sources: '',
};

/** What a builder gives back: the request, or the first thing the reader must fix. */
export type Built<T> = { ok: true; request: T } | { ok: false; error: string };

/** Any reader-typed year form: `384 BCE`, `c. 1724`, `ca 50 BC`, `1724 CE`, `-384`. */
const YEAR_PATTERN =
  /^(?<circa>c\.?|ca\.?|circa)?\s*(?<sign>-)?(?<year>\d{1,4})\s*(?<era>bce|bc|ce|ad)?$/i;

/**
 * Reads a year as people write it. Returns null for an empty field and throws a
 * message for anything else it cannot read.
 */
export function parseYear(text: string): HistoricalDate | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  const match = YEAR_PATTERN.exec(trimmed);
  const groups = match?.groups;
  if (!groups?.year) throw new Error(`“${trimmed}” is not a year such as 384 BCE or c. 1724`);
  const number = Number(groups.year);
  if (number === 0) throw new Error('there is no year zero');
  const era = groups.era?.toLowerCase();
  const beforeCommonEra = groups.sign === '-' || era === 'bce' || era === 'bc';
  if (groups.sign === '-' && era) throw new Error(`“${trimmed}” gives the era twice`);
  const date: HistoricalDate = { year: beforeCommonEra ? -number : number };
  if (groups.circa) date.circa = true;
  return date;
}

/** A kind as the form lists it: `religious-leader` reads "Religious leader". */
export function kindLabel(kind: ThinkerKind): string {
  return kind[0]!.toUpperCase() + kind.slice(1).replaceAll('-', ' ');
}

/** One source per non-empty line. */
export function parseSources(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

type RelationFields = RelationSuggestion['relation'];

function buildRelationFields(draft: RelationDraft): Built<RelationFields> {
  if (!draft.target) return { ok: false, error: 'Pick who the relation is with.' };
  if (draft.note.trim() === '')
    return { ok: false, error: 'Say in a sentence what the relation was.' };
  const sources = parseSources(draft.sources);
  if (sources.length === 0) return { ok: false, error: 'Give at least one source.' };
  if (sources.length > FORM_LIMITS.sources) {
    return { ok: false, error: `Give at most ${FORM_LIMITS.sources} sources.` };
  }
  return {
    ok: true,
    request: {
      type: draft.type,
      target: draft.target,
      confidence: draft.confidence,
      note: draft.note.trim(),
      sources,
    },
  };
}

/** A new relation for a thinker already on the map. */
export function buildRelationSuggestion(
  thinker: string | null,
  draft: RelationDraft,
  credit: string,
): Built<RelationSuggestion> {
  if (!thinker) return { ok: false, error: 'Pick the thinker the relation belongs to.' };
  if (thinker === draft.target) {
    return { ok: false, error: 'A thinker cannot be related to themselves.' };
  }
  const relation = buildRelationFields(draft);
  if (!relation.ok) return relation;
  return {
    ok: true,
    request: {
      suggestion: 'relation',
      thinker,
      relation: relation.request,
      ...withCredit(credit),
    },
  };
}

/** A thinker not yet on the map, with how they relate to thinkers who are. */
export function buildThinkerSuggestion(
  draft: ThinkerDraft,
  credit: string,
): Built<ThinkerSuggestion> {
  const name = draft.name.trim();
  if (name === '') return { ok: false, error: 'Give the thinker’s name.' };
  if (draft.summary.trim() === '') {
    return { ok: false, error: 'Say in a few sentences who they were.' };
  }
  const wikidata = draft.wikidata.trim().toUpperCase();
  if (wikidata !== '' && !/^Q\d+$/.test(wikidata)) {
    return { ok: false, error: 'A Wikidata ID looks like Q868.' };
  }

  let born: HistoricalDate | null;
  let died: HistoricalDate | null;
  try {
    born = parseYear(draft.born);
    died = parseYear(draft.died);
  } catch (error) {
    return { ok: false, error: `Year: ${(error as Error).message}.` };
  }
  if (born && died && died.year < born.year) {
    return { ok: false, error: 'The year of death comes before the year of birth.' };
  }

  const relations: RelationFields[] = [];
  for (const [position, relationDraft] of draft.relations.entries()) {
    const relation = buildRelationFields(relationDraft);
    if (!relation.ok) return { ok: false, error: `Relation ${position + 1}: ${relation.error}` };
    relations.push(relation.request);
  }
  if (relations.length === 0) {
    return { ok: false, error: 'Give at least one relation to a thinker on the map.' };
  }

  const nativeName = draft.nativeName.trim();
  return {
    ok: true,
    request: {
      suggestion: 'thinker',
      thinker: {
        name,
        ...(nativeName && { native_name: nativeName }),
        kind: draft.kind,
        ...(born && { born }),
        ...(died && { died }),
        era: draft.era,
        ...(wikidata && { wikidata }),
        summary: draft.summary.trim(),
        relations,
      },
      ...withCredit(credit),
    },
  };
}

function withCredit(credit: string): { credit?: string } {
  const trimmed = credit.trim();
  return trimmed ? { credit: trimmed } : {};
}
