import { describe, expect, it } from 'vitest';
import { formatDate, formatLifespan } from './dates.ts';

describe('formatDate', () => {
  it('writes negative years as BCE', () => {
    expect(formatDate({ year: -384 })).toBe('384 BCE');
  });

  it('marks approximate years with c.', () => {
    expect(formatDate({ year: -428, circa: true })).toBe('c. 428 BCE');
  });

  it('labels early CE years so they are not read as BCE', () => {
    expect(formatDate({ year: 354 })).toBe('354 CE');
  });

  it('leaves modern years unlabelled', () => {
    expect(formatDate({ year: 1899 })).toBe('1899');
  });
});

describe('formatLifespan', () => {
  it('puts the era once at the end when both dates share it', () => {
    expect(formatLifespan({ born: { year: -428, circa: true }, died: { year: -348 } })).toBe(
      'c. 428 – 348 BCE',
    );
  });

  it('labels both ends when the lifespan crosses from BCE to CE', () => {
    expect(formatLifespan({ born: { year: -4, circa: true }, died: { year: 65 } })).toBe(
      'c. 4 BCE – 65 CE',
    );
  });

  it('writes modern lifespans without an era', () => {
    expect(formatLifespan({ born: { year: 1899 }, died: { year: 1992 } })).toBe('1899 – 1992');
  });

  it('uses fl. when only the floruit is known', () => {
    expect(formatLifespan({ floruit: { year: -441, circa: true } })).toBe('fl. c. 441 BCE');
  });

  it('says born when there is no death date', () => {
    expect(formatLifespan({ born: { year: -515, circa: true } })).toBe('born c. 515 BCE');
  });

  it('returns undefined when nothing is known', () => {
    expect(formatLifespan({})).toBeUndefined();
  });
});
