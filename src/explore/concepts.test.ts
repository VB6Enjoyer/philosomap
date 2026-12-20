import { describe, expect, it } from 'vitest';
import type { ConceptLink, ConceptRole } from '../data/schema.ts';
import { conceptYear, shownConcepts } from './concepts.ts';

function link(concept: string, thinker: string, role: ConceptRole = 'developed'): ConceptLink {
  return { id: `concept:${concept}:${thinker}`, concept, thinker, role, confidence: 'documented' };
}

const LINKS = [
  link('natural-law', 'aristotle'),
  link('natural-law', 'aquinas'),
  link('spontaneous-order', 'hayek'),
];

describe('shownConcepts', () => {
  it('shows every concept linked to a thinker on the map, with only those links', () => {
    const shown = shownConcepts(LINKS, new Set(['aquinas', 'hayek']), null);

    expect(shown.concepts).toEqual(new Set(['natural-law', 'spontaneous-order']));
    expect(shown.links.map(({ thinker }) => thinker)).toEqual(['aquinas', 'hayek']);
  });

  it('leaves out a concept none of whose thinkers is on the map', () => {
    const shown = shownConcepts(LINKS, new Set(['aquinas']), null);

    expect(shown.concepts).toEqual(new Set(['natural-law']));
  });

  it('shows only the concepts wanted, when some are named', () => {
    const shown = shownConcepts(
      LINKS,
      new Set(['aquinas', 'hayek']),
      new Set(['spontaneous-order']),
    );

    expect(shown.concepts).toEqual(new Set(['spontaneous-order']));
    expect(shown.links.map(({ thinker }) => thinker)).toEqual(['hayek']);
  });
});

describe('conceptYear', () => {
  const born = new Map([
    ['aristotle', -384],
    ['aquinas', 1225],
    ['hayek', 1899],
    ['hume', 1711],
  ]);
  const birthYear = (id: string) => born.get(id);

  it('dates a concept by the earliest of those who originated it', () => {
    const links = [link('x', 'aristotle', 'developed'), link('x', 'aquinas', 'originated')];

    expect(conceptYear(links, birthYear)).toBe(1225);
  });

  it('falls back on those who developed it, then on its critics', () => {
    expect(conceptYear([link('x', 'hayek'), link('x', 'hume')], birthYear)).toBe(1711);
    expect(conceptYear([link('x', 'hume', 'critiqued')], birthYear)).toBe(1711);
  });

  it('leaves out those who only adopted it, who came after it arose', () => {
    expect(conceptYear([link('x', 'aquinas', 'adopted')], birthYear)).toBeUndefined();
  });

  it('is undefined when no linked thinker has a known birth year', () => {
    expect(conceptYear([link('x', 'anonymous', 'originated')], birthYear)).toBeUndefined();
  });
});
