import { describe, expect, it } from 'vitest';
import { isImageLicense, licenseLabel, licenseUrl } from './imageLicense.ts';

describe('isImageLicense', () => {
  it('accepts the public domain and CC0', () => {
    expect(isImageLicense('public-domain')).toBe(true);
    expect(isImageLicense('cc0')).toBe(true);
  });

  it('accepts CC BY and CC BY-SA in any version, ported or not', () => {
    for (const code of [
      'cc-by-2.0',
      'cc-by-4.0',
      'cc-by-sa-1.0',
      'cc-by-sa-3.0-de',
      'cc-by-sa-2.0-kr',
    ]) {
      expect(isImageLicense(code)).toBe(true);
    }
  });

  it('rejects licences that forbid commercial use or changes', () => {
    expect(isImageLicense('cc-by-nc-4.0')).toBe(false);
    expect(isImageLicense('cc-by-nd-4.0')).toBe(false);
  });

  it('rejects a licence without a version and anything else', () => {
    expect(isImageLicense('cc-by-sa')).toBe(false);
    expect(isImageLicense('cc-by-5.0')).toBe(false);
    expect(isImageLicense('gfdl')).toBe(false);
  });
});

describe('licenseLabel', () => {
  it('names each licence as credits usually do', () => {
    expect(licenseLabel('public-domain')).toBe('public domain');
    expect(licenseLabel('cc0')).toBe('CC0');
    expect(licenseLabel('cc-by-4.0')).toBe('CC BY 4.0');
    expect(licenseLabel('cc-by-sa-3.0')).toBe('CC BY-SA 3.0');
    expect(licenseLabel('cc-by-sa-3.0-de')).toBe('CC BY-SA 3.0 DE');
  });
});

describe('licenseUrl', () => {
  it('links CC licences to their deed, ported versions to theirs', () => {
    expect(licenseUrl('cc0')).toBe('https://creativecommons.org/publicdomain/zero/1.0/');
    expect(licenseUrl('cc-by-2.0')).toBe('https://creativecommons.org/licenses/by/2.0/');
    expect(licenseUrl('cc-by-sa-4.0')).toBe('https://creativecommons.org/licenses/by-sa/4.0/');
    expect(licenseUrl('cc-by-sa-3.0-de')).toBe(
      'https://creativecommons.org/licenses/by-sa/3.0/de/',
    );
  });

  it('gives no link for the public domain', () => {
    expect(licenseUrl('public-domain')).toBeNull();
  });
});
