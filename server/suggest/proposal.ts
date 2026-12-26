/**
 * Turns a checked suggestion into the pull request that proposes it: which
 * file changes, how, and what the commit and the pull request say. It reads
 * the repository to make sure the thinkers named are on the map and that the
 * suggestion is not already recorded or waiting for review.
 */
import { parse } from 'yaml';
import type { Relation, RelationType } from '../../src/data/schema.ts';
import { slugify } from '../../scripts/wikidata/draft.ts';
import { DuplicateRelationError, draftThinkerFile, isDraftFile, withRelation } from './files.ts';
import type { FileProposal, GitHubClient } from './github.ts';
import type { RelationSuggestion, ThinkerSuggestion } from './request.ts';

export const SUGGESTION_BRANCH_PREFIX = 'suggestion/';
/** `skip-changelog`: a reader's suggestion is data; the reviewer adds an entry if one is wanted. */
export const SUGGESTION_LABELS = ['suggestion', 'skip-changelog'];

const MAX_COMMIT_HEADER = 72;

const RELATION_VERBS: Record<RelationType, string> = {
  studied_under: 'studied under',
  influenced_by: 'was influenced by',
  critiqued: 'critiqued',
  collaborated: 'collaborated with',
  debated: 'debated',
};

/** A suggestion that cannot be proposed, with the HTTP status that says why. */
export class SuggestionError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'SuggestionError';
    this.status = status;
  }
}

export interface ProposalContext {
  github: GitHubClient;
  /** Head branches of the open pull requests, to spot a suggestion already waiting. */
  openHeads: readonly string[];
  /** ISO date, for the draft's header comment. */
  today: string;
  /** Makes each branch name unique. */
  suffix: string;
}

export function proposeSuggestion(
  suggestion: RelationSuggestion | ThinkerSuggestion,
  context: ProposalContext,
): Promise<FileProposal> {
  return suggestion.suggestion === 'relation'
    ? proposeRelation(suggestion, context)
    : proposeThinker(suggestion, context);
}

async function proposeRelation(
  suggestion: RelationSuggestion,
  { github, openHeads, suffix }: ProposalContext,
): Promise<FileProposal> {
  const { thinker: thinkerId, relation } = suggestion;
  const branchStem = `${SUGGESTION_BRANCH_PREFIX}relation-${thinkerId}-${relation.type}-${relation.target}-`;
  refuseIfWaiting(openHeads, branchStem, 'This relation');

  const path = `data/thinkers/${thinkerId}.yaml`;
  const file = await github.readFile(path);
  if (!file || isDraftFile(file.text)) {
    throw new SuggestionError(404, `There is no thinker "${thinkerId}" on the map.`);
  }
  const targetName = await nameOnMap(github, relation.target);

  let text: string;
  try {
    text = await withRelation(file.text, relation);
  } catch (error) {
    if (error instanceof DuplicateRelationError) {
      throw new SuggestionError(409, 'The map already records this relation.');
    }
    throw error;
  }

  const thinkerName = nameIn(file.text) ?? thinkerId;
  const verb = RELATION_VERBS[relation.type];
  return {
    branch: branchStem + suffix,
    path,
    text,
    replacing: file.sha,
    ...commitAndTitle([
      `suggest that ${thinkerId} ${verb} ${relation.target}`,
      `suggest a relation for ${thinkerId}`,
      'suggest a relation',
    ]),
    body: pullBody(
      [
        `**Relation:** ${thinkerName} ${verb} ${targetName} (${relation.confidence}), added to \`${path}\`.`,
      ],
      suggestion.credit,
    ),
    labels: SUGGESTION_LABELS,
  };
}

async function proposeThinker(
  suggestion: ThinkerSuggestion,
  { github, openHeads, today, suffix }: ProposalContext,
): Promise<FileProposal> {
  const { thinker } = suggestion;
  const id = slugify(thinker.name);
  if (!id) throw new SuggestionError(400, 'The name needs some letters or digits.');
  const branchStem = `${SUGGESTION_BRANCH_PREFIX}thinker-${id}-`;
  refuseIfWaiting(openHeads, branchStem, `${thinker.name}`);

  const path = `data/thinkers/${id}.yaml`;
  if (await github.readFile(path)) {
    throw new SuggestionError(409, `${thinker.name} is already in the dataset.`);
  }
  await requireEra(github, thinker.era);
  for (const relation of thinker.relations) await nameOnMap(github, relation.target);

  const wikidata = thinker.wikidata
    ? [`**Wikidata:** [${thinker.wikidata}](https://www.wikidata.org/wiki/${thinker.wikidata})`]
    : [];
  return {
    branch: branchStem + suffix,
    path,
    text: await draftThinkerFile(id, suggestion, today),
    ...commitAndTitle([`suggest ${id} as a draft thinker`, 'suggest a draft thinker']),
    body: pullBody(
      [
        `**Thinker:** \`${thinker.name.replaceAll('`', '')}\`, as a draft in \`${path}\` with ${relationCount(thinker.relations)}. It stays off the map until \`status: draft\` is deleted.`,
        ...wikidata,
      ],
      suggestion.credit,
    ),
    labels: SUGGESTION_LABELS,
  };
}

function refuseIfWaiting(openHeads: readonly string[], branchStem: string, what: string): void {
  if (openHeads.some((head) => head.startsWith(branchStem))) {
    throw new SuggestionError(409, `${what} has already been suggested and is waiting for review.`);
  }
}

/** The name of a published thinker or school, which a relation may point at. */
async function nameOnMap(github: GitHubClient, id: string): Promise<string> {
  for (const folder of ['thinkers', 'schools']) {
    const file = await github.readFile(`data/${folder}/${id}.yaml`);
    if (!file) continue;
    if (isDraftFile(file.text)) break;
    return nameIn(file.text) ?? id;
  }
  throw new SuggestionError(404, `There is no thinker or school "${id}" on the map.`);
}

async function requireEra(github: GitHubClient, era: string): Promise<void> {
  const file = await github.readFile('data/eras.yaml');
  const eras: unknown = file ? parse(file.text) : [];
  const known =
    Array.isArray(eras) &&
    eras.some(
      (entry: unknown) =>
        typeof entry === 'object' && entry !== null && 'id' in entry && entry.id === era,
    );
  if (!known) throw new SuggestionError(400, `There is no era "${era}".`);
}

/** The `name` recorded in a data file. */
export function nameIn(yamlText: string): string | undefined {
  const data: unknown = parse(yamlText);
  return typeof data === 'object' &&
    data !== null &&
    'name' in data &&
    typeof data.name === 'string'
    ? data.name
    : undefined;
}

function relationCount(relations: readonly Relation[]): string {
  return relations.length === 1 ? 'one relation' : `${relations.length} relations`;
}

/**
 * The commit message and the pull request's title, both Conventional Commits
 * as the repository's checks require, using the first subject short enough
 * for commitlint's header limit.
 */
function commitAndTitle(subjects: string[]): { commitMessage: string; title: string } {
  const headers = subjects.map((subject) => `feat(data): ${subject}`);
  const title =
    headers.find((candidate) => candidate.length <= MAX_COMMIT_HEADER) ?? headers.at(-1) ?? '';
  return {
    title,
    commitMessage: `${title}\n\nSuggested by a reader through the form on the site.\n`,
  };
}

function pullBody(lines: string[], credit: string | undefined): string {
  return [
    'A reader suggested this through the form on the site.',
    '',
    ...lines,
    ...(credit ? [`**Suggested by:** ${credit}`] : []),
    '',
    'Before merging, review it with the checklist in CONTRIBUTING.md: the sources should support the note, the confidence should fit them, and the text should be in the reader’s own words. You can edit this branch.',
  ].join('\n');
}
