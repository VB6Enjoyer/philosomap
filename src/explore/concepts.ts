/** Which concepts the map draws, and when on the timeline each one arose. */
import type { ConceptLink, ConceptRole } from '../data/schema.ts';

/** The concepts drawn among the thinkers, and their links to the thinkers on the map. */
export interface ConceptOverlay {
  concepts: ReadonlySet<string>;
  links: readonly ConceptLink[];
}

/**
 * The concepts linked to a thinker on the map, with only the links to those
 * thinkers: every such concept when `wanted` is null, else only those named.
 */
export function shownConcepts(
  links: readonly ConceptLink[],
  visibleThinkers: ReadonlySet<string>,
  wanted: ReadonlySet<string> | null,
): ConceptOverlay {
  const shownLinks = links.filter(
    (link) => visibleThinkers.has(link.thinker) && (wanted === null || wanted.has(link.concept)),
  );
  return { concepts: new Set(shownLinks.map((link) => link.concept)), links: shownLinks };
}

/** Whose birth dates a concept, in order of preference; those who adopted it came later. */
const DATING_ROLES: readonly ConceptRole[] = ['originated', 'developed', 'critiqued'];

/**
 * The year a concept arose: the earliest birth among those who originated it,
 * else among those who developed it, else among its critics.
 */
export function conceptYear(
  links: readonly ConceptLink[],
  birthYear: (thinkerId: string) => number | undefined,
): number | undefined {
  for (const role of DATING_ROLES) {
    const years = links.flatMap((link) =>
      link.role === role ? (birthYear(link.thinker) ?? []) : [],
    );
    if (years.length > 0) return Math.min(...years);
  }
  return undefined;
}
