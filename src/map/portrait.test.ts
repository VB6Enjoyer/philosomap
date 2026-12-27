import { describe, expect, it } from 'vitest';
import { mapPortraitUrl, portraitCrop, portraitUrl } from './portrait.ts';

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

describe('mapPortraitUrl', () => {
  it('serves the small copy of a recorded portrait', () => {
    const image = {
      file: 'plato.jpg',
      source: 'https://commons.wikimedia.org/wiki/File:Plato.jpg',
      license: 'public-domain' as const,
      credit: 'Unknown sculptor',
    };

    expect(mapPortraitUrl({ name: 'Plato', image }, '#123456')).toBe('/images/small/plato.jpg');
  });

  it('falls back to the same initials avatar as the drawer', () => {
    expect(mapPortraitUrl({ name: 'Plato' }, '#123456')).toBe(
      portraitUrl({ name: 'Plato' }, '#123456'),
    );
  });
});

describe('portraitCrop', () => {
  it('cuts a tall portrait nearer its top, where the head is', () => {
    expect(portraitCrop(100, 200)).toEqual({ left: 0, top: 20, side: 100 });
  });

  it('cuts a wide portrait evenly on both sides', () => {
    expect(portraitCrop(200, 100)).toEqual({ left: 50, top: 0, side: 100 });
  });
});
