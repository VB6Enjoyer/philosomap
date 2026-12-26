import { describe, expect, it } from 'vitest';
import { isWikipedia, sourceAuthor } from './sources.ts';

describe('isWikipedia', () => {
  it.each(['Wikipedia, Plato', 'Wikipedia (German), Adolf Bastian', 'German Wikipedia, Neisser'])(
    'knows %s',
    (source) => expect(isWikipedia(source)).toBe(true),
  );

  it('does not take a work that only mentions Wikipedia for it', () => {
    expect(isWikipedia('Joseph Reagle, Good Faith Collaboration: Wikipedia (2010)')).toBe(false);
  });
});

describe('sourceAuthor', () => {
  it('is whoever comes before the work', () => {
    expect(sourceAuthor('Aristotle, Metaphysics I.6')).toBe('Aristotle');
  });

  it('counts every Wikipedia as one', () => {
    expect(sourceAuthor('German Wikipedia, Hans Neisser')).toBe('Wikipedia');
  });
});
