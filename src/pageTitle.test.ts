import { describe, expect, it } from 'vitest';
import { compileGraph } from './data/compile.ts';
import { indexGraph } from './data/graphIndex.ts';
import { makeDataset, makeSchool, makeThinker } from './data/testing/factories.ts';
import { pageTitle } from './pageTitle.ts';

const index = indexGraph(
  compileGraph(
    makeDataset({
      thinkers: [makeThinker('plato', { name: 'Plato' })],
      schools: [makeSchool('stoicism', { name: 'Stoicism' })],
    }),
  ),
);

describe('pageTitle', () => {
  it('names the open thinker', () => {
    expect(pageTitle(index, { kind: 'thinker', id: 'plato' })).toBe('Plato · Philosomap');
  });

  it('names the open school', () => {
    expect(pageTitle(index, { kind: 'school', id: 'stoicism' })).toBe('Stoicism · Philosomap');
  });

  it('is the site name when nothing is open', () => {
    expect(pageTitle(index, null)).toBe('Philosomap');
  });

  it('is the site name for a link to an unknown thinker', () => {
    expect(pageTitle(index, { kind: 'thinker', id: 'nobody' })).toBe('Philosomap');
  });
});
