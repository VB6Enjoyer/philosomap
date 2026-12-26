import { describe, expect, it } from 'vitest';
import { needsPreviewImages } from './needed.ts';

describe('needsPreviewImages', () => {
  it('skips the images on a branch deployment, whose pages point to the live site’s', () => {
    expect(needsPreviewImages({ VERCEL_ENV: 'preview' })).toBe(false);
  });

  it('draws them for the live site', () => {
    expect(needsPreviewImages({ VERCEL_ENV: 'production' })).toBe(true);
  });

  it('draws them away from Vercel, so that CI and local builds try them', () => {
    expect(needsPreviewImages({})).toBe(true);
  });
});
