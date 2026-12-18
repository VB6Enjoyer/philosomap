import { describe, expect, it } from 'vitest';
import { INDEX_PAGE_PATH, textPagePath } from './textPages.ts';

describe('textPagePath', () => {
  it('is the thinker page for a thinker', () => {
    expect(textPagePath({ kind: 'thinker', id: 'plato' })).toBe('/thinkers/plato/');
  });

  it('is the school page for a school', () => {
    expect(textPagePath({ kind: 'school', id: 'stoicism' })).toBe('/schools/stoicism/');
  });

  it('is the concept page for a concept', () => {
    expect(textPagePath({ kind: 'concept', id: 'natural-law' })).toBe('/concepts/natural-law/');
  });

  it('is the index of thinkers when nothing is selected', () => {
    expect(textPagePath(null)).toBe(INDEX_PAGE_PATH);
  });
});
