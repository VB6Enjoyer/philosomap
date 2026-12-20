import { describe, expect, it } from 'vitest';
import type { ConceptLink, ConceptRole } from '../data/schema.ts';
import { groupConceptLinks, groupThinkerConcepts } from './conceptLinks.ts';

function link(concept: string, role: ConceptRole, thinker: string): ConceptLink {
  return { id: `concept:${concept}:${thinker}`, concept, thinker, role, confidence: 'documented' };
}

const links = [
  link('natural-law', 'developed', 'aquinas'),
  link('natural-law', 'critiqued', 'bentham'),
  link('natural-law', 'originated', 'zeno-of-citium'),
  link('natural-law', 'adopted', 'locke'),
  link('utilitarianism', 'originated', 'bentham'),
];

function summarize(groups: ReturnType<typeof groupConceptLinks>) {
  return groups.map((group) => [group.label, group.entries.map((entry) => entry.otherId)]);
}

describe('groupConceptLinks', () => {
  it('lists a concept’s thinkers by role, originators first', () => {
    expect(summarize(groupConceptLinks(links, 'natural-law'))).toEqual([
      ['Originated by', ['zeno-of-citium']],
      ['Developed by', ['aquinas']],
      ['Adopted by', ['locke']],
      ['Criticized by', ['bentham']],
    ]);
  });

  it('is empty for a concept with no links', () => {
    expect(groupConceptLinks(links, 'dialectic')).toEqual([]);
  });
});

describe('groupThinkerConcepts', () => {
  it('lists the concepts a thinker originated, developed or criticized', () => {
    expect(summarize(groupThinkerConcepts(links, 'bentham'))).toEqual([
      ['Originated', ['utilitarianism']],
      ['Criticized', ['natural-law']],
    ]);
  });

  it('lists the concepts a thinker adopted', () => {
    expect(summarize(groupThinkerConcepts(links, 'locke'))).toEqual([['Adopted', ['natural-law']]]);
  });

  it('is empty for a thinker linked to no concept', () => {
    expect(groupThinkerConcepts(links, 'plato')).toEqual([]);
  });
});
