import { describe, expect, it } from 'vitest';
import { historicalDate, itemIds, parseYear, PROPERTY } from './entity.ts';
import { item, makeEntity, statement, time } from './testing.ts';

describe('parseYear', () => {
  it('reads BCE years with historical numbering', () => {
    expect(parseYear('-0384-00-00T00:00:00Z')).toBe(-384);
    expect(parseYear('+1899-08-24T00:00:00Z')).toBe(1899);
  });

  it('rejects year 0 and malformed values', () => {
    expect(parseYear('+0000-00-00T00:00:00Z')).toBeUndefined();
    expect(parseYear('384 BC')).toBeUndefined();
  });
});

describe('historicalDate', () => {
  const birth = (...statements: unknown[]) =>
    historicalDate(
      makeEntity({ claims: { [PROPERTY.dateOfBirth]: statements } }),
      PROPERTY.dateOfBirth,
    );

  it('returns an exact year', () => {
    expect(birth(statement(time('-0384')))).toEqual({ year: -384 });
  });

  it('prefers the preferred statement and ignores the others', () => {
    expect(
      birth(statement(time('-0383')), statement(time('-0384'), { rank: 'preferred' })),
    ).toEqual({ year: -384 });
  });

  it('marks competing values of the same rank as circa', () => {
    expect(birth(statement(time('-0384')), statement(time('-0383')))).toEqual({
      year: -384,
      circa: true,
    });
  });

  it('marks decade or century precision as circa', () => {
    expect(birth(statement(time('-0470', 8)))).toEqual({ year: -470, circa: true });
  });

  it('marks dates qualified as circa or disputed', () => {
    const circa = statement(time('-0624'), {
      qualifiers: { [PROPERTY.sourcingCircumstances]: [item('Q5727902')] },
    });

    expect(birth(circa)).toEqual({ year: -624, circa: true });
  });

  it('ignores deprecated statements and dates vaguer than a century', () => {
    expect(birth(statement(time('-0384'), { rank: 'deprecated' }))).toBeUndefined();
    expect(birth(statement(time('-0500', 6)))).toBeUndefined();
  });
});

describe('itemIds', () => {
  it('lists linked items once each, in order', () => {
    const entity = makeEntity({
      claims: {
        [PROPERTY.influencedBy]: [
          statement(item('Q859')),
          statement(item('Q913')),
          statement(item('Q859')),
        ],
      },
    });

    expect(itemIds(entity, PROPERTY.influencedBy)).toEqual(['Q859', 'Q913']);
  });
});
