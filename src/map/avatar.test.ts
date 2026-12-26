import { describe, expect, it } from 'vitest';
import { avatarDataUrl, initials } from './avatar.ts';

describe('initials', () => {
  it('uses the first letter of a single name', () => {
    expect(initials('Plato')).toBe('P');
  });

  it('skips lowercase particles', () => {
    expect(initials('Zeno of Elea')).toBe('ZE');
  });

  it('takes the first and last capitalized words of long names', () => {
    expect(initials('José Ortega y Gasset')).toBe('JG');
  });

  it('handles letters outside ASCII', () => {
    expect(initials('Ἀριστοτέλης')).toBe('Ἀ'.toUpperCase());
  });
});

describe('avatarDataUrl', () => {
  it('produces an SVG data URL containing the text', () => {
    const url = avatarDataUrl('ZE', '#3f7cc4');

    expect(url.startsWith('data:image/svg+xml')).toBe(true);
    expect(decodeURIComponent(url)).toContain('>ZE</text>');
  });

  it('writes in white, or in black where white would not be readable', () => {
    expect(decodeURIComponent(avatarDataUrl('ZE', '#3f7cc4'))).toContain('fill="#ffffff"');
    expect(decodeURIComponent(avatarDataUrl('ZE', '#fafafa'))).toContain('fill="#000000"');
  });

  it('escapes markup in the text', () => {
    expect(decodeURIComponent(avatarDataUrl('<&', '#000'))).toContain('&lt;&amp;');
  });
});
