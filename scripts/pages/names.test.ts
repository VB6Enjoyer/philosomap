import { describe, expect, it } from 'vitest';
import { makeThinker } from '../../src/data/testing/factories.ts';
import { familyName, givenName, hasFamilyNameFirst } from './names.ts';

const named = (name: string, overrides: Parameters<typeof makeThinker>[1] = {}) =>
  makeThinker('someone', { name, ...overrides });
const bornIn = (name: string, country: string) =>
  named(name, { origin: { place: 'Somewhere', modern_country: country } });

describe('hasFamilyNameFirst', () => {
  it('goes by nationality when the birthplace is unknown', () => {
    expect(hasFamilyNameFirst(named('Kim Yongok', { country: 'South Korea' }))).toBe(true);
  });
});

describe('givenName', () => {
  it('takes the first word of a name', () => {
    expect(givenName(named('John Stuart Mill'))).toBe('John');
  });

  it('looks past a title', () => {
    expect(givenName(named('Pope John XXIII'))).toBe('John');
  });

  it('is unknown for someone known by initials', () => {
    expect(givenName(named('A. J. Ayer'))).toBeUndefined();
  });

  it('does not take a word for "son of" as a name', () => {
    expect(givenName(named('Ibn Khaldun'))).toBeUndefined();
  });

  it('does not take a band for a person', () => {
    expect(givenName(named('Gang of Four', { kind: 'band' }))).toBeUndefined();
  });

  it('does not take a Chinese family name for a given one', () => {
    expect(givenName(bornIn('Wang Yangming', 'China'))).toBeUndefined();
  });
});

describe('familyName', () => {
  it('takes the last word of a Western name', () => {
    expect(familyName(bornIn('Adam Smith', 'United Kingdom'))).toBe('Smith');
  });

  it('takes the first word of a Chinese name', () => {
    expect(familyName(bornIn('Wang Yangming', 'China'))).toBe('Wang');
  });

  it('goes by the era where the birthplace is unknown', () => {
    expect(familyName(named('Zhang Zai', { eras: ['later-east-asian'] }))).toBe('Zhang');
  });

  it('looks past "Jr."', () => {
    expect(familyName(named('Martin Luther King Jr.'))).toBe('King');
  });

  it.each(['Plato', 'Zeno of Citium', 'Pliny the Elder', 'Frederick II', 'Pope Francis'])(
    'finds none in %s',
    (name) => {
      expect(familyName(named(name))).toBeUndefined();
    },
  );

  it('is unknown for Japanese names, which appear in either order', () => {
    expect(familyName(bornIn('Haruki Murakami', 'Japan'))).toBeUndefined();
  });
});
