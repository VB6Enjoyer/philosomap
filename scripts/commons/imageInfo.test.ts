import { describe, expect, it } from 'vitest';
import {
  creditLine,
  extensionFor,
  freeLicense,
  licenseName,
  normalizeFileName,
  plainText,
} from './imageInfo.ts';

const field = (value: string) => ({ value });

describe('freeLicense', () => {
  it('accepts public domain and CC0', () => {
    expect(freeLicense({ License: field('pd') })).toBe('public-domain');
    expect(freeLicense({ License: field('cc0') })).toBe('cc0');
  });

  it('rejects every other license, including attribution-only ones', () => {
    expect(freeLicense({ License: field('cc-by-sa-4.0') })).toBeUndefined();
    expect(freeLicense({ License: field('cc-by-4.0') })).toBeUndefined();
  });

  it('rejects a file with no license code, whatever its short name says', () => {
    expect(freeLicense({ LicenseShortName: field('Public domain') })).toBeUndefined();
  });
});

describe('licenseName', () => {
  it('prefers the human-readable short name', () => {
    expect(
      licenseName({ License: field('cc-by-sa-4.0'), LicenseShortName: field('CC BY-SA 4.0') }),
    ).toBe('CC BY-SA 4.0');
  });
});

describe('creditLine', () => {
  it('names the artist and the photographer as plain text', () => {
    const metadata = {
      Artist: field(
        '<bdi>After <a href="https://en.wikipedia.org/wiki/Lysippos">Lysippos</a></bdi>',
      ),
      Credit: field('<a href="//commons.wikimedia.org/wiki/User:Jastrow">Jastrow</a> (2006)'),
    };

    expect(creditLine(metadata)).toBe('After Lysippos; Jastrow (2006)');
  });

  it('falls back to the object name, then to Commons', () => {
    expect(creditLine({ ObjectName: field('Bust of Plato') })).toBe('Bust of Plato');
    expect(creditLine({})).toBe('Wikimedia Commons');
  });

  it('cuts very long credits short', () => {
    expect(creditLine({ Artist: field('x'.repeat(500)) })).toHaveLength(200);
  });
});

describe('plainText', () => {
  it('strips tags and decodes entities', () => {
    expect(plainText('<i>Pierre &amp; Marie</i>&#32;&#x41;&nbsp;b')).toBe('Pierre & Marie A b');
  });
});

describe('normalizeFileName', () => {
  it('drops the File: prefix and underscores', () => {
    expect(normalizeFileName('File:Bust_of_Plato.jpg')).toBe('Bust of Plato.jpg');
  });
});

describe('extensionFor', () => {
  it('maps image types to extensions and refuses others', () => {
    expect(extensionFor('image/jpeg')).toBe('jpg');
    expect(extensionFor('image/png; charset=binary')).toBe('png');
    expect(extensionFor('image/svg+xml')).toBeUndefined();
    expect(extensionFor(null)).toBeUndefined();
  });
});
