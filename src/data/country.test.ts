import { describe, expect, it } from 'vitest';
import { countryOf } from './country.ts';

describe('countryOf', () => {
  it('is the country the birthplace is in today', () => {
    expect(countryOf({ origin: { place: 'Stagira', modern_country: 'Greece' } })).toBe('Greece');
  });

  it('is the nationality of a thinker whose birthplace is unknown', () => {
    expect(countryOf({ country: 'India' })).toBe('India');
  });

  it('is unknown when neither is recorded', () => {
    expect(countryOf({ origin: { place: 'Oddiyana' } })).toBeUndefined();
  });
});
