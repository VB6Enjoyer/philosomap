import { describe, expect, it } from 'vitest';
import { portraitUrl } from './portrait.ts';

describe('portraitUrl', () => {
  it('serves a recorded portrait from the public images folder', () => {
    const image = {
      file: 'plato.jpg',
      source: 'https://commons.wikimedia.org/wiki/File:Plato.jpg',
      license: 'public-domain' as const,
      credit: 'Unknown sculptor',
    };

    expect(portraitUrl({ name: 'Plato', image }, '#123456')).toBe('/images/plato.jpg');
  });

  it('falls back to an initials avatar', () => {
    expect(portraitUrl({ name: 'Plato' }, '#123456')).toMatch(/^data:image\/svg\+xml/);
  });
});
