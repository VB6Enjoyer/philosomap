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

  it('accepts CC BY and CC BY-SA, keeping their version', () => {
    expect(freeLicense({ License: field('cc-by-sa-4.0') })).toBe('cc-by-sa-4.0');
    expect(freeLicense({ License: field('CC-BY-2.0') })).toBe('cc-by-2.0');
    expect(freeLicense({ License: field('cc-by-sa-3.0-de') })).toBe('cc-by-sa-3.0-de');
  });

  it('rejects every other license, such as non-commercial ones or the GFDL', () => {
    expect(freeLicense({ License: field('cc-by-nc-sa-4.0') })).toBeUndefined();
    expect(freeLicense({ License: field('gfdl') })).toBeUndefined();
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

  it('falls back to Commons when no one is credited', () => {
    expect(creditLine({})).toBe('Wikimedia Commons');
  });

  it('says a label once when Commons repeats it in a hidden span', () => {
    const metadata = {
      Artist: field(
        '<span lang="en">Anonymous</span><span style="display:none">Unknown author</span>',
      ),
    };

    expect(creditLine(metadata)).toBe('Anonymous');
  });

  it('drops links and footnote marks', () => {
    const metadata = {
      Artist: field('Nadar'),
      Credit: field(
        '<a href="https://www.nypl.org/x">https://www.nypl.org/x</a> The New York Public Library [1]',
      ),
    };

    expect(creditLine(metadata)).toBe('Nadar; The New York Public Library');
  });

  it('names an author given only as a link to their Commons user page', () => {
    const metadata = {
      Artist: field(
        '<a class="external free" href="https://commons.wikimedia.org/wiki/User:Sailko">https://commons.wikimedia.org/wiki/User:Sailko</a>',
      ),
    };

    expect(creditLine(metadata)).toBe('Sailko');
  });

  it('leaves out provenance notes and stock phrases from the Credit field', () => {
    const credits = [
      'Own work',
      'Cropped from <a href="https://archive.org/details/x">https://archive.org/details/x</a>',
      'From German Wikipedia: de:Bild:Karneades.jpeg',
      'one or more third parties have made copyright claims against Wikimedia Commons',
      'Scanned Photo from a book entitled Sayr mulhimah, first translated into Arabic',
    ];

    for (const credit of credits) {
      expect(creditLine({ Artist: field('Thomas Stanley'), Credit: field(credit) })).toBe(
        'Thomas Stanley',
      );
    }
  });

  it('credits a derivative work without the source file names', () => {
    const metadata = {
      Artist: field(
        '<ul><li><a href="//commons.wikimedia.org/wiki/File:Diogenes-statue-Sinop.JPG">Diogenes-statue-Sinop.JPG</a>: Tony f</li>' +
          '<li>derivative work: <a href="//commons.wikimedia.org/wiki/User:Singinglemon">Singinglemon</a> (<a href="//commons.wikimedia.org/wiki/User_talk:Singinglemon">talk</a>)</li></ul>',
      ),
    };

    expect(creditLine(metadata)).toBe('Tony f, derivative work by Singinglemon');
  });

  it('shortens the note naming the original uploader', () => {
    const metadata = {
      Artist: field(
        'The original uploader was <a href="//de.wikipedia.org/wiki/User:Galilea">Galilea</a> at <a href="//de.wikipedia.org/">German Wikipedia</a>.',
      ),
    };

    expect(creditLine(metadata)).toBe('Galilea at German Wikipedia');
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
