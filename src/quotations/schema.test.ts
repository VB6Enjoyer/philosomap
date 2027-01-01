import { describe, expect, it } from 'vitest';
import { MAX_WORDS_PER_PASSAGE, MAX_WORDS_PER_WORK, quotedWorkSchema } from './schema.ts';

function words(count: number): string {
  return Array.from({ length: count }, () => 'palabra').join(' ');
}

function parseWork(texts: string[], overrides: Record<string, unknown> = {}) {
  return quotedWorkSchema.safeParse({
    id: 'yofre-fue-cuba',
    work: 'Juan B. Yofre, Fue Cuba (2014)',
    rights: 'copyrighted',
    language: 'es',
    passages: texts.map((text) => ({ relations: ['a:critiqued:b'], place: '14', text })),
    ...overrides,
  });
}

describe('quotedWorkSchema', () => {
  it('accepts a passage of a copyrighted work at the limit, not counting marks of omission', () => {
    expect(parseWork([`${words(MAX_WORDS_PER_PASSAGE)} […]`]).success).toBe(true);
  });

  it('rejects a longer passage of a copyrighted work', () => {
    expect(parseWork([words(MAX_WORDS_PER_PASSAGE + 1)]).success).toBe(false);
  });

  it('rejects too many short passages of one copyrighted work', () => {
    const passage = words(MAX_WORDS_PER_PASSAGE);
    const most = MAX_WORDS_PER_WORK / MAX_WORDS_PER_PASSAGE;
    expect(parseWork(Array(most).fill(passage)).success).toBe(true);
    expect(parseWork([...Array(most).fill(passage), 'palabra']).success).toBe(false);
  });

  it('sets no limit on a work in the public domain', () => {
    const passage = words(MAX_WORDS_PER_WORK + 1);
    expect(parseWork([passage], { rights: 'public-domain' }).success).toBe(true);
  });

  it('rejects a translation without its translator', () => {
    const passages = [
      { relations: ['a:critiqued:b'], place: '14', text: 'uno', translation: 'one' },
    ];
    expect(parseWork([], { passages }).success).toBe(false);
    expect(parseWork([], { passages, translator: 'Ana Ruiz' }).success).toBe(true);
  });

  it('accepts a work without a translator when each translation names its own', () => {
    const passage = { relations: ['a:critiqued:b'], place: '14', text: 'uno', translation: 'one' };
    const named = { ...passage, translator: 'Ana Ruiz' };
    expect(parseWork([], { passages: [named] }).success).toBe(true);
    expect(parseWork([], { passages: [named, passage] }).success).toBe(false);
  });
});
