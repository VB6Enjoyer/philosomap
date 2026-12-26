/** Fills the About text with figures from the data, so that it never states an outdated one. */
import { countChecks } from '../../src/data/citation.ts';
import type { Site } from './render.ts';
import { relationCitations, restingOnWikipedia } from './sources.ts';

const PLACEHOLDER = /\{\{([a-z-]+)\}\}/g;

/**
 * Replaces each `{{name}}` in the About text with its figure.
 *
 * @throws Error when the text names a figure that does not exist.
 */
export function fillFigures(aboutHtml: string, site: Site): string {
  const figures = aboutFigures(site);
  return aboutHtml.replace(PLACEHOLDER, (_, name: string) => {
    const value = figures[name];
    if (value === undefined) throw new Error(`The About text names an unknown figure: "${name}"`);
    return value;
  });
}

function aboutFigures({ graph, details, origin }: Site): Record<string, string> {
  const citations = relationCitations(details);
  const checks = countChecks(citations);
  const linked = new Set(graph.edges.flatMap(({ source, target }) => [source, target]));
  return {
    origin,
    thinkers: formatCount(graph.thinkers.length),
    relations: formatCount(graph.edges.length),
    concepts: formatCount(graph.concepts.length),
    unlinked: formatCount(graph.thinkers.filter(({ id }) => !linked.has(id)).length),
    'without-school': formatCount(
      graph.thinkers.filter(({ schools }) => schools.length === 0).length,
    ),
    citations: formatCount(citations.length),
    'checked-by-ai': formatCount(checks.ai),
    'checked-by-person': formatCount(checks.person),
    'wikipedia-share': percentOf(restingOnWikipedia(graph, details)),
    'documented-wikipedia-share': percentOf(restingOnWikipedia(graph, details, 'documented')),
  };
}

function formatCount(count: number): string {
  return count.toLocaleString('en');
}

function percentOf({ count, total }: { count: number; total: number }): string {
  return `${Math.round((count / Math.max(total, 1)) * 100)}%`;
}
