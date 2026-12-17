import { describe, expect, it } from 'vitest';
import { siteOrigin } from './siteOrigin.ts';

describe('siteOrigin', () => {
  it('uses the production domain Vercel names during its builds', () => {
    expect(siteOrigin({ VERCEL_PROJECT_PRODUCTION_URL: 'philosomap.org' })).toBe(
      'https://philosomap.org',
    );
  });

  it('falls back to the project\u2019s Vercel domain elsewhere', () => {
    expect(siteOrigin({})).toBe('https://philosomap-seven.vercel.app');
  });

  it('refuses a value that is not a plain host name', () => {
    expect(() => siteOrigin({ VERCEL_PROJECT_PRODUCTION_URL: 'evil.org/"><script>' })).toThrow(
      'VERCEL_PROJECT_PRODUCTION_URL',
    );
  });
});
