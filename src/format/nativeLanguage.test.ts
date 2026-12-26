import { describe, expect, it } from 'vitest';
import { nativeLanguage } from './nativeLanguage.ts';

describe('nativeLanguage', () => {
  it.each([
    ['Πλάτων', 'Greece', 'el'],
    ['孔子', 'China', 'zh'],
    ['西田 幾多郎', 'Japan', 'ja'],
    ['水木 しげる', undefined, 'ja'],
    ['李滉', 'South Korea', 'ko'],
    ['유자명', 'South Korea', 'ko'],
    ['ابن رشد', 'Spain', 'ar'],
    ['ملاصدرا شیرازی', 'Iran', 'fa'],
    ['محمد اقبال لاہوری', 'Pakistan', 'ur'],
    ['Лев Толстой', 'Russia', 'ru'],
    ['Михайло Драгоманів', 'Ukraine', 'uk'],
    ['বেগম রোকেয়া', 'Bangladesh', 'bn'],
  ])('reads %s (%s) as %s', (name, country, language) => {
    expect(nativeLanguage({ native_name: name, country })).toBe(language);
  });

  it('leaves names in Latin letters to the page', () => {
    expect(nativeLanguage({ native_name: 'Niels Henrik David Bohr' })).toBeUndefined();
  });

  it('has none for a thinker without a native name', () => {
    expect(nativeLanguage({ country: 'Greece' })).toBeUndefined();
  });
});
