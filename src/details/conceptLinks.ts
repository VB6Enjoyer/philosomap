import type { ConceptLink, ConceptRole } from '../data/schema.ts';

export interface ConceptLinkEntry {
  /** The thinker, from a concept's side, or the concept, from a thinker's side. */
  otherId: string;
  link: ConceptLink;
}

export interface ConceptLinkGroup {
  role: ConceptRole;
  label: string;
  entries: ConceptLinkEntry[];
}

/** Roles in the order the drawer lists them, with how each reads from either end. */
const ROLE_LABELS: readonly { role: ConceptRole; byThinker: string; ofConcept: string }[] = [
  { role: 'originated', byThinker: 'Originated by', ofConcept: 'Originated' },
  { role: 'developed', byThinker: 'Developed by', ofConcept: 'Developed' },
  { role: 'adopted', byThinker: 'Adopted by', ofConcept: 'Adopted' },
  { role: 'critiqued', byThinker: 'Criticized by', ofConcept: 'Criticized' },
];

/** A concept's thinkers, grouped by the part each played in it. */
export function groupConceptLinks(
  links: readonly ConceptLink[],
  conceptId: string,
): ConceptLinkGroup[] {
  return ROLE_LABELS.map(({ role, byThinker }) => ({
    role,
    label: byThinker,
    entries: links
      .filter((link) => link.concept === conceptId && link.role === role)
      .map((link) => ({ otherId: link.thinker, link })),
  })).filter((group) => group.entries.length > 0);
}

/** The concepts one thinker originated, developed, adopted or criticized. */
export function groupThinkerConcepts(
  links: readonly ConceptLink[],
  thinkerId: string,
): ConceptLinkGroup[] {
  return ROLE_LABELS.map(({ role, ofConcept }) => ({
    role,
    label: ofConcept,
    entries: links
      .filter((link) => link.thinker === thinkerId && link.role === role)
      .map((link) => ({ otherId: link.concept, link })),
  })).filter((group) => group.entries.length > 0);
}
