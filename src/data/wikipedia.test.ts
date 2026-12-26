import { describe, expect, it } from 'vitest';
import { isWikipedia, restsOnWikipedia } from './wikipedia.ts';

describe('isWikipedia', () => {
  it.each(['Wikipedia, Plato', 'Wikipedia (German), Adolf Bastian', 'German Wikipedia, Neisser'])(
    'knows %s',
    (source) => expect(isWikipedia(source)).toBe(true),
  );

  it('does not take a work that only mentions Wikipedia for it', () => {
    expect(isWikipedia('Joseph Reagle, Good Faith Collaboration: Wikipedia (2010)')).toBe(false);
  });
});

describe('restsOnWikipedia', () => {
  it('is false once any other work is cited', () => {
    expect(restsOnWikipedia(['Wikipedia, Plato', 'German Wikipedia, Platon'])).toBe(true);
    expect(restsOnWikipedia(['Wikipedia, Plato', 'Plato, Apology 34a'])).toBe(false);
  });
});
