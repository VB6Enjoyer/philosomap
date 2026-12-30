import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileDetails, compileGraph } from '../../src/data/compile.ts';
import { makeDataset, makeRelation, makeThinker } from '../../src/data/testing/factories.ts';
import { AI_CHECKER } from '../../src/data/vocabulary.ts';
import { fillFigures } from './about.ts';

const dataset = makeDataset({
  thinkers: [
    makeThinker('socrates'),
    makeThinker('laozi'),
    makeThinker('plato', {
      relations: [
        makeRelation('studied_under', 'socrates', { sources: ['Wikipedia, Plato'] }),
        makeRelation('critiqued', 'socrates', { confidence: 'scholarly' }),
      ],
    }),
  ],
});
const site = {
  graph: compileGraph(dataset),
  details: compileDetails(dataset),
  quotations: {},
  origin: 'https://example.org',
};

describe('fillFigures', () => {
  it('counts the citations and those that were checked', () => {
    const checked = (text: string, by: string) => ({ text, checked: { by, on: '2026-12-26' } });
    const checkedDataset = makeDataset({
      thinkers: [
        makeThinker('socrates'),
        makeThinker('plato', {
          relations: [
            makeRelation('studied_under', 'socrates', {
              sources: [
                'Phaedo 59b',
                checked('Apology 34a', AI_CHECKER),
                checked('Letter VII', 'Ana'),
              ],
            }),
          ],
        }),
      ],
    });
    const checkedSite = {
      ...site,
      graph: compileGraph(checkedDataset),
      details: compileDetails(checkedDataset),
    };

    expect(
      fillFigures('{{citations}}: {{checked-by-ai}} AI, {{checked-by-person}} person', checkedSite),
    ).toBe('3: 1 AI, 1 person');
  });

  it('puts in figures counted from the data', () => {
    const text = '{{thinkers}} thinkers, {{unlinked}} unlinked, {{wikipedia-share}} on Wikipedia';

    expect(fillFigures(text, site)).toBe('3 thinkers, 1 unlinked, 50% on Wikipedia');
  });

  it('counts documented relations apart', () => {
    expect(fillFigures('{{documented-wikipedia-share}}', site)).toBe('100%');
  });

  it('refuses a figure it does not know', () => {
    expect(() => fillFigures('{{thinkres}}', site)).toThrow('thinkres');
  });
});

describe('the About text', () => {
  const about = fillFigures(
    readFileSync(resolve(import.meta.dirname, '../../pages/about.html'), 'utf8'),
    site,
  );

  it('has every figure filled in', () => {
    expect(about).not.toContain('{{');
  });

  it('has a place for every link within the page', () => {
    const targets = [...about.matchAll(/href="#([^"]+)"/g)].map(([, id]) => id);

    expect(targets.filter((id) => !about.includes(`id="${id}"`))).toEqual([]);
  });
});
