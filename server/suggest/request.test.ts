import { describe, expect, it } from 'vitest';
import { LIMITS, suggestionSchema } from './request.ts';

const relation = {
  type: 'studied_under',
  target: 'socrates',
  confidence: 'documented',
  note: 'Followed him in Athens.',
  sources: ['Plato, Apology 34a'],
};

const relationRequest = { suggestion: 'relation', thinker: 'plato', relation };

const thinkerRequest = {
  suggestion: 'thinker',
  thinker: {
    name: 'Hipparchia of Maroneia',
    kind: 'philosopher',
    born: { year: -350, circa: true },
    era: 'hellenistic',
    wikidata: 'Q271883',
    summary: 'A Cynic who shared the life of Crates.',
    relations: [{ ...relation, target: 'crates-of-thebes' }],
  },
};

describe('suggestionSchema', () => {
  it('accepts a relation between two thinkers', () => {
    expect(suggestionSchema.parse(relationRequest)).toEqual(relationRequest);
  });

  it('accepts a thinker with a relation to someone on the map', () => {
    expect(suggestionSchema.parse(thinkerRequest)).toEqual(thinkerRequest);
  });

  it('makes line breaks and control characters in text single spaces', () => {
    const parsed = suggestionSchema.parse({
      ...relationRequest,
      relation: { ...relation, note: '  Followed\n\nhim\u0000 in Athens. ' },
    });

    expect(parsed.suggestion === 'relation' && parsed.relation.note).toBe(
      'Followed him in Athens.',
    );
  });

  it('rejects a relation without a source', () => {
    expect(
      suggestionSchema.safeParse({ ...relationRequest, relation: { ...relation, sources: [] } })
        .success,
    ).toBe(false);
  });

  it('rejects a note longer than the limit', () => {
    const note = 'a'.repeat(LIMITS.note + 1);

    expect(
      suggestionSchema.safeParse({ ...relationRequest, relation: { ...relation, note } }).success,
    ).toBe(false);
  });

  it('rejects a thinker related to themselves', () => {
    expect(
      suggestionSchema.safeParse({
        ...relationRequest,
        relation: { ...relation, target: 'plato' },
      }).success,
    ).toBe(false);
  });

  it('rejects fields it does not know, so nothing unchecked reaches the files', () => {
    expect(suggestionSchema.safeParse({ ...relationRequest, status: 'published' }).success).toBe(
      false,
    );
  });

  it('rejects an ID that is not a slug, so it cannot name another path', () => {
    expect(suggestionSchema.safeParse({ ...relationRequest, thinker: '../plato' }).success).toBe(
      false,
    );
  });

  it('keeps only letters, digits and simple punctuation in the credit, so it cannot mention anyone', () => {
    const parsed = suggestionSchema.parse({ ...relationRequest, credit: '@someone <b>Ana</b>' });

    expect(parsed.credit).toBe('someone bAnab');
  });
});
