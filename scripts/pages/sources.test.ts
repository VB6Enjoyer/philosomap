import { describe, expect, it } from 'vitest';
import { sourceAuthor } from './sources.ts';

describe('sourceAuthor', () => {
  it('is whoever comes before the work', () => {
    expect(sourceAuthor('Aristotle, Metaphysics I.6')).toBe('Aristotle');
  });

  it('counts every Wikipedia as one', () => {
    expect(sourceAuthor('German Wikipedia, Hans Neisser')).toBe('Wikipedia');
  });
});
