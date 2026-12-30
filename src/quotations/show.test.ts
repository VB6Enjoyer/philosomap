import { describe, expect, it } from 'vitest';
import { AI_CHECKER } from '../data/vocabulary.ts';
import type { Quotation } from './compile.ts';
import { creditOf } from './show.ts';

const passage: Quotation = { place: '14', text: 'uno', language: 'es', copyrighted: false };

describe('creditOf', () => {
  it('names an editor who is also the translator once', () => {
    const credit = creditOf({ ...passage, edition: 'R. D. Hicks', translator: 'R. D. Hicks' });
    expect(credit).toBe('Text and translation: R. D. Hicks');
  });

  it('names the editor and the translator apart when they differ', () => {
    const credit = creditOf({ ...passage, edition: 'John Burnet', translator: 'Benjamin Jowett' });
    expect(credit).toBe('Text: John Burnet · Translation: Benjamin Jowett');
  });

  it('says when a translation is our own and the work is in copyright', () => {
    const credit = creditOf({ ...passage, copyrighted: true, translator: AI_CHECKER });
    expect(credit).toBe('Translation: ours, by AI · In copyright, quoted as evidence');
  });
});
