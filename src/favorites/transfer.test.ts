import { describe, expect, it } from 'vitest';
import type { NamedEntry } from '../namedEntry.ts';
import {
  additionSummary,
  favoritesFile,
  favoritesLink,
  favoritesSentence,
  linkedFavorites,
  readFavoritesFile,
} from './transfer.ts';

const IDS = ['immanuel-kant', 'stoicism', 'natural-law'];

describe('favorites files', () => {
  it('give back the entries they were made with, in order', () => {
    expect(readFavoritesFile(favoritesFile(IDS))).toEqual(IDS);
  });

  it('leave out repeated entries and what is not an ID', () => {
    const file = JSON.stringify({
      format: 'philosomap-favorites',
      version: 1,
      favorites: ['plato', 'plato', 7, '<img src=x>', null],
    });
    expect(readFavoritesFile(file)).toEqual(['plato']);
  });

  it('are refused when they are not JSON', () => {
    expect(() => readFavoritesFile('PNG')).toThrow('damaged');
  });

  it('are refused when they are some other JSON', () => {
    for (const other of ['null', '[]', '{"favorites":["plato"]}']) {
      expect(() => readFavoritesFile(other)).toThrow('not a favorites file');
    }
  });

  it('are refused when a later version of the site made them', () => {
    const file = '{"format":"philosomap-favorites","version":2,"favorites":[]}';
    expect(() => readFavoritesFile(file)).toThrow('newer');
  });
});

describe('favorites links', () => {
  it('carry the entries where no server sees them', () => {
    const link = new URL(favoritesLink(IDS, 'https://example.org/thinkers/?theme=dark#/x'));
    expect(link.origin + link.pathname + link.search).toBe('https://example.org/');
    expect(linkedFavorites(link.hash)).toEqual(IDS);
  });

  it('leave out what is not an ID', () => {
    expect(linkedFavorites('#/?favorites=plato,<b>,,plato')).toEqual(['plato']);
  });

  it('are told from other links', () => {
    for (const hash of ['', '#/', '#/thinker/plato', '#/?layout=timeline', '#favorites=plato']) {
      expect(linkedFavorites(hash)).toEqual([]);
    }
  });
});

describe('favoritesSentence', () => {
  const thinker = (name: string): NamedEntry => ({ kind: 'thinker', id: 'any', name });

  it('lists several thinkers', () => {
    const names = ['Immanuel Kant', 'Aristotle', 'Murray Rothbard', 'Karl Marx'];
    expect(favoritesSentence(names.map(thinker))).toBe(
      'My favorite thinkers are Immanuel Kant, Aristotle, Murray Rothbard and Karl Marx.',
    );
  });

  it('speaks of a single one in the singular', () => {
    expect(favoritesSentence([thinker('Plato')])).toBe('My favorite thinker is Plato.');
  });

  it('gives schools and concepts their own sentences', () => {
    expect(
      favoritesSentence([
        { kind: 'concept', id: 'natural-law', name: 'Natural law' },
        thinker('Plato'),
        { kind: 'school', id: 'stoicism', name: 'Stoicism' },
      ]),
    ).toBe(
      'My favorite thinker is Plato. My favorite school is Stoicism. My favorite concept is Natural law.',
    );
  });

  it('does not double the full stop of a name that ends in one', () => {
    expect(favoritesSentence([thinker('Robert Lucas Jr.')])).toBe(
      'My favorite thinker is Robert Lucas Jr.',
    );
  });
});

describe('additionSummary', () => {
  it('says how many were added, were there before, and are gone from the map', () => {
    expect(additionSummary({ added: 1, already: 0, unknown: 0 })).toBe('Added 1 favorite.');
    expect(additionSummary({ added: 5, already: 2, unknown: 1 })).toBe(
      'Added 5 favorites. You already had 2. 1 is no longer on the map.',
    );
  });

  it('says so when there was nothing to add', () => {
    expect(additionSummary({ added: 0, already: 0, unknown: 0 })).toBe(
      'There are no favorites in that file.',
    );
  });
});
