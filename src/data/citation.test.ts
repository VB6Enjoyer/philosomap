import { describe, expect, it } from 'vitest';
import { checkMark, citationText, countChecks } from './citation.ts';
import { AI_CHECKER } from './vocabulary.ts';

const plain = 'Plato, Apology 34a';
const byAi = { text: 'Plato, Phaedo 59b', checked: { by: AI_CHECKER, on: '2026-12-26' } };
const byPerson = { text: 'Plato, Republic 514a', checked: { by: 'Ana Ruiz', on: '2027-01-15' } };

describe('citationText', () => {
  it('is the same for a citation with a check and one without', () => {
    expect([plain, byAi].map(citationText)).toEqual(['Plato, Apology 34a', 'Plato, Phaedo 59b']);
  });
});

describe('checkMark', () => {
  it('says that a bare citation has not been checked', () => {
    expect(checkMark(plain)).toEqual({ status: 'unchecked', label: 'Not checked' });
  });

  it('tells a check by the AI assistant from one by a person', () => {
    expect(checkMark(byAi)).toEqual({ status: 'ai', label: 'Checked by AI, 2026-12-26' });
    expect(checkMark(byPerson)).toEqual({
      status: 'person',
      label: 'Checked by Ana Ruiz, 2027-01-15',
    });
  });
});

describe('countChecks', () => {
  it('counts the citations of each status', () => {
    expect(countChecks([plain, byAi, byAi, byPerson])).toEqual({ unchecked: 1, ai: 2, person: 1 });
  });

  it('counts nothing when there are no citations', () => {
    expect(countChecks([])).toEqual({ unchecked: 0, ai: 0, person: 0 });
  });
});
