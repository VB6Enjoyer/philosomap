import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileDetails, compileGraph } from '../../src/data/compile.ts';
import { makeDataset, makeRelation, makeThinker } from '../../src/data/testing/factories.ts';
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
  origin: 'https://example.org',
};

describe('fillFigures', () => {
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
