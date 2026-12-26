/**
 * What an entry's connections rest on, told in a line under its summary. It
 * counts rather than judges: a source other than Wikipedia can be weak too.
 */
import { restsOnWikipedia } from '../data/wikipedia.ts';
import { countChecks, type CheckStatus } from '../data/citation.ts';
import type { Citation, ConceptLink, Details, GraphEdge } from '../data/schema.ts';

export interface Sourcing {
  /** Connections citing a work other than Wikipedia, as a share from 0 to 1. */
  share: number;
  text: string;
  /** How many of the connections' citations were compared with the text, and by whom. */
  checks: string;
}

/**
 * @param edges Relations of a thinker or school; those of others are ignored.
 * @param conceptLinks The same, for a thinker or concept.
 * @returns null for an entry with no connections.
 */
export function sourcingOf(
  id: string,
  edges: readonly GraphEdge[],
  conceptLinks: readonly ConceptLink[],
  details: Details,
): Sourcing | null {
  const sources = [
    ...edges
      .filter(({ source, target }) => source === id || target === id)
      .flatMap((edge) => sourcesIn(details.edges, edge.id)),
    ...conceptLinks
      .filter(({ thinker, concept }) => thinker === id || concept === id)
      .flatMap((link) => sourcesIn(details.conceptLinks, link.id)),
  ];
  const total = sources.length;
  if (total === 0) return null;
  const onWikipedia = sources.filter(restsOnWikipedia).length;
  return {
    share: (total - onWikipedia) / total,
    text: describe(total, onWikipedia),
    checks: describeChecks(countChecks(sources.flat())),
  };
}

/** None when the text is missing, as when it was updated between loading the map and the drawer's text. */
function sourcesIn(texts: Details['edges'], id: string): Citation[][] {
  const text = texts[id];
  return text ? [text.sources] : [];
}

function describe(total: number, onWikipedia: number): string {
  if (total === 1) {
    return onWikipedia === 0
      ? 'The one connection here cites a work other than Wikipedia.'
      : 'The one connection here rests on Wikipedia alone.';
  }
  const all = total === 2 ? 'Both' : `All ${total}`;
  if (onWikipedia === 0) return `${all} connections here cite works other than Wikipedia.`;
  if (onWikipedia === total) return `${all} connections here rest on Wikipedia alone.`;
  return `${total - onWikipedia} of ${total} connections here cite works other than Wikipedia.`;
}

function describeChecks({ unchecked, ai, person }: Record<CheckStatus, number>): string {
  const checked = ai + person;
  const total = checked + unchecked;
  if (checked === 0) {
    return total === 1
      ? 'Its citation has not been checked against the text.'
      : `None of the ${total} citations has been checked against the text.`;
  }
  const checkers = [
    ...(person > 0 ? [`${person} by a person`] : []),
    ...(ai > 0 ? [`${ai} by AI`] : []),
  ];
  return `Citations checked against the text: ${checked} of ${total}, ${checkers.join(' and ')}.`;
}
