import { describe, expect, it } from 'vitest';
import { formatNobel } from './nobel.ts';

describe('formatNobel', () => {
  it('names each prize won with its year', () => {
    const won = [
      { prize: 'physics' as const, year: 1903 },
      { prize: 'chemistry' as const, year: 1911 },
    ];
    expect(formatNobel({ won, nominated: [] })).toBe('Physics (1903), Chemistry (1911)');
  });

  it('says that a prize was only nominated for', () => {
    expect(formatNobel({ won: [], nominated: ['literature', 'peace'] })).toBe(
      'Nominated for Literature and Peace',
    );
  });

  it('adds the nominations of a winner after the prizes', () => {
    expect(formatNobel({ won: [{ prize: 'literature', year: 1950 }], nominated: ['peace'] })).toBe(
      'Literature (1950); nominated for Peace',
    );
  });
});
