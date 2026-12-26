/** What two thinkers have in common, where they part, and what ties them to each other. */
import type { ConceptLink, ConceptRole, GraphEdge, RelationType } from '../data/schema.ts';
import type { PathStep } from './path.ts';

export interface SharedGroup {
  label: string;
  /** Whom both are tied to in that way. */
  ids: string[];
}

/** Someone one of the two learned from and the other criticized. */
export interface DividedOver {
  id: string;
  learner: string;
  critic: string;
}

export interface SharedConcept {
  id: string;
  /** The part each played in it, the first thinker's first. */
  roles: readonly [ConceptRole, ConceptRole];
}

export interface Comparison {
  /** Relations between the two themselves. */
  between: PathStep[];
  shared: SharedGroup[];
  divided: DividedOver[];
  concepts: SharedConcept[];
}

/** `any` is for the relations that read the same from both ends. */
type Side = 'outgoing' | 'incoming' | 'any';

const LEARNING: readonly RelationType[] = ['studied_under', 'influenced_by'];

/** In the order the panel lists them. */
const SHARED_TIES: readonly { label: string; types: readonly RelationType[]; side: Side }[] = [
  { label: 'Both learned from', types: LEARNING, side: 'outgoing' },
  { label: 'Both taught or influenced', types: LEARNING, side: 'incoming' },
  { label: 'Both criticized', types: ['critiqued'], side: 'outgoing' },
  { label: 'Criticized both', types: ['critiqued'], side: 'incoming' },
  { label: 'Both worked with', types: ['collaborated'], side: 'any' },
  { label: 'Both debated', types: ['debated'], side: 'any' },
];

/** @param compareIds Puts the IDs of each list in order. */
export function compareThinkers(
  edges: readonly GraphEdge[],
  conceptLinks: readonly ConceptLink[],
  leftId: string,
  rightId: string,
  compareIds: (left: string, right: string) => number,
): Comparison {
  const tied = (id: string, types: readonly RelationType[], side: Side) =>
    tiedTo(edges, id, types, side);
  const shared = SHARED_TIES.map(({ label, types, side }) => ({
    label,
    ids: inBoth(tied(leftId, types, side), tied(rightId, types, side)).sort(compareIds),
  })).filter(({ ids }) => ids.length > 0);

  const dividedBetween = (learner: string, critic: string): DividedOver[] => {
    const criticized = tied(critic, ['critiqued'], 'outgoing');
    const criticLearnedFrom = tied(critic, LEARNING, 'outgoing');
    return inBoth(tied(learner, LEARNING, 'outgoing'), criticized)
      .filter((id) => !criticLearnedFrom.has(id))
      .map((id) => ({ id, learner, critic }));
  };

  return {
    between: stepsBetween(edges, leftId, rightId),
    shared,
    divided: [...dividedBetween(leftId, rightId), ...dividedBetween(rightId, leftId)].sort(
      (left, right) => compareIds(left.id, right.id),
    ),
    concepts: sharedConcepts(conceptLinks, leftId, rightId),
  };
}

/**
 * The relations the map lights for a comparison, each as a step: those between
 * the two, then from the first to everyone they are both tied to and on to the
 * second. Only relations among `edges`, those the map shows, are used.
 */
export function comparisonSteps(
  edges: readonly GraphEdge[],
  leftId: string,
  rightId: string,
): PathStep[] {
  const everyTie = (id: string) =>
    edges.flatMap((edge) => {
      const other = otherEnd(edge, id);
      return other === null ? [] : [{ other, edge }];
    });
  const leftTies = everyTie(leftId);
  const rightTies = everyTie(rightId);
  const common = new Set(
    inBoth(
      new Set(leftTies.map(({ other }) => other)),
      new Set(rightTies.map(({ other }) => other)),
    ),
  );
  return [
    ...stepsBetween(edges, leftId, rightId),
    ...leftTies
      .filter(({ other }) => common.has(other))
      .map(({ other, edge }) => ({ from: leftId, to: other, edge })),
    ...rightTies
      .filter(({ other }) => common.has(other))
      .map(({ other, edge }) => ({ from: other, to: rightId, edge })),
  ];
}

function stepsBetween(edges: readonly GraphEdge[], leftId: string, rightId: string): PathStep[] {
  return edges
    .filter((edge) => otherEnd(edge, leftId) === rightId)
    .map((edge) => ({ from: leftId, to: rightId, edge }));
}

function tiedTo(
  edges: readonly GraphEdge[],
  id: string,
  types: readonly RelationType[],
  side: Side,
): Set<string> {
  return new Set(
    edges.flatMap((edge) => {
      if (!types.includes(edge.type)) return [];
      if (side !== 'incoming' && edge.source === id) return [edge.target];
      if (side !== 'outgoing' && edge.target === id) return [edge.source];
      return [];
    }),
  );
}

function inBoth(left: ReadonlySet<string>, right: ReadonlySet<string>): string[] {
  return [...left].filter((id) => right.has(id));
}

function otherEnd({ source, target }: GraphEdge, id: string): string | null {
  if (source === id) return target;
  return target === id ? source : null;
}

function sharedConcepts(
  links: readonly ConceptLink[],
  leftId: string,
  rightId: string,
): SharedConcept[] {
  const rightRoles = new Map(
    links.filter(({ thinker }) => thinker === rightId).map(({ concept, role }) => [concept, role]),
  );
  return links.flatMap(({ thinker, concept, role }) => {
    const rightRole = rightRoles.get(concept);
    return thinker === leftId && rightRole
      ? [{ id: concept, roles: [role, rightRole] as const }]
      : [];
  });
}
