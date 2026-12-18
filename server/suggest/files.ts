/**
 * The data files a suggestion changes: a new draft thinker, or one more
 * relation in an existing thinker's file. Both come out formatted the way
 * `npm run format` would leave them, so the pull request passes the Format
 * check, and are checked against the thinker schema before they are sent.
 */
import { format } from 'prettier/standalone';
import * as yamlPlugin from 'prettier/plugins/yaml';
import { Document, isMap, isScalar, parse, parseDocument } from 'yaml';
import { thinkerSchema, type Relation, type Thinker } from '../../src/data/schema.ts';
import { renderDraft } from '../../scripts/wikidata/draft.ts';
import type { ThinkerSuggestion } from './request.ts';

/**
 * The project's Prettier settings (.prettierrc). Repeated here because the
 * deployed function has no access to that file; a test keeps the two in step.
 */
export const DATA_FORMAT = { printWidth: 100, singleQuote: true, trailingComma: 'all' } as const;

/** Suggested thinkers start at the importer's default tier; the reviewer sets the real one. */
const SUGGESTED_TIER = 3;

export async function formatData(yamlText: string): Promise<string> {
  return format(yamlText, { ...DATA_FORMAT, parser: 'yaml', plugins: [yamlPlugin] });
}

/**
 * A new thinker file with `status: draft`, so the thinker stays off the map
 * until reviewed even if the pull request is merged as it is.
 *
 * @param suggestedOn ISO date, recorded in the header comment.
 */
export async function draftThinkerFile(
  id: string,
  { thinker: suggested }: ThinkerSuggestion,
  suggestedOn: string,
): Promise<string> {
  const thinker: Thinker = {
    id,
    status: 'draft',
    name: suggested.name,
    ...(suggested.native_name && { native_name: suggested.native_name }),
    alt_names: [],
    kind: suggested.kind,
    tier: SUGGESTED_TIER,
    ...(suggested.born && { born: suggested.born }),
    ...(suggested.died && { died: suggested.died }),
    eras: [suggested.era],
    schools: [],
    fields: [],
    ...(suggested.wikidata && { wikidata: suggested.wikidata }),
    summary: suggested.summary,
    key_ideas: [],
    works: [],
    relations: suggested.relations,
  };
  thinkerSchema.parse(thinker);
  const comments = [
    `Suggested by a reader through the form on the site on ${suggestedOn}; hidden from the map until reviewed.`,
    'Review it with the checklist in CONTRIBUTING.md ("Reviewing a draft"), then delete `status: draft`.',
  ];
  return formatData(renderDraft({ thinker, comments }));
}

/**
 * The thinker file's text with `relation` added at the end of its relations,
 * keeping the rest of the file as written.
 *
 * @throws if the file is not a valid thinker or already records this relation.
 */
export async function withRelation(yamlText: string, relation: Relation): Promise<string> {
  const known = thinkerSchema.parse(parse(yamlText));
  if (recordsRelation(known, relation)) {
    throw new DuplicateRelationError(known.id, relation);
  }

  const formatted = await formatData(appendRelation(yamlText, relation));
  thinkerSchema.parse(parse(formatted));
  return formatted;
}

/** Splices the relation's text into the file: after the last one, or as a new `relations` list. */
function appendRelation(yamlText: string, relation: Relation): string {
  const root = parseDocument(yamlText).contents;
  if (!isMap(root)) throw new Error('the thinker file is not a YAML mapping');
  const itemText = new Document([relation]).toString({ lineWidth: 0 }).replace(/^(?=.)/gm, '  ');
  const relations = root.items.find((pair) => isScalar(pair.key) && pair.key.value === 'relations');
  const keyStart = isScalar(relations?.key) ? relations.key.range?.[0] : undefined;
  const value = relations?.value as {
    range?: [number, number, number];
    flow?: boolean;
    items?: unknown[];
  } | null;
  const valueEnd = value?.range?.[1];

  if (keyStart === undefined || valueEnd === undefined) {
    const lineBreak = yamlText === '' || yamlText.endsWith('\n') ? '' : '\n';
    return `${yamlText}${lineBreak}relations:\n${itemText}`;
  }
  // A flow list (`relations: []`) is rewritten as a block list holding the new relation.
  if (value?.flow) {
    if (value.items?.length) throw new Error('relations are written as a flow list; edit by hand');
    return `${yamlText.slice(0, keyStart)}relations:\n${itemText.trimEnd()}${yamlText.slice(valueEnd)}`;
  }
  // A block list's range ends after its last line break, if it has one.
  const before = yamlText.slice(0, valueEnd);
  const lineBreak = before.endsWith('\n') ? '' : '\n';
  return before + lineBreak + itemText + yamlText.slice(valueEnd);
}

export class DuplicateRelationError extends Error {
  constructor(thinkerId: string, relation: Pick<Relation, 'type' | 'target'>) {
    super(`${thinkerId} already records ${relation.type} ${relation.target}`);
    this.name = 'DuplicateRelationError';
  }
}

/** Whether a thinker file's text is marked as a draft. */
export function isDraftFile(yamlText: string): boolean {
  const data: unknown = parse(yamlText);
  return typeof data === 'object' && data !== null && 'status' in data && data.status === 'draft';
}

function recordsRelation(thinker: Thinker, relation: Pick<Relation, 'type' | 'target'>): boolean {
  return thinker.relations.some(
    (known) => known.type === relation.type && known.target === relation.target,
  );
}
