import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CHOICES,
  addressWith,
  linkedChoices,
  resolveDisplay,
  storedChoices,
} from './options.ts';

const PLAIN_DEVICE = { light: false, moreContrast: false, reducedMotion: false };

describe('linkedChoices', () => {
  it('reads the options an address names', () => {
    expect(linkedChoices('?images=off&theme=light')).toEqual({ images: 'off', theme: 'light' });
  });

  it('ignores values and options that do not exist', () => {
    expect(linkedChoices('?images=none&theme=&toString=1&utm_source=x&font=sans')).toEqual({
      font: 'sans',
    });
  });
});

describe('storedChoices', () => {
  it('reads what was saved', () => {
    expect(storedChoices('{"contrast":"high"}')).toEqual({ contrast: 'high' });
  });

  it.each([null, '', '{"contrast"', 'null', '"high"', '{"contrast":["high"]}'])(
    'is empty for %s',
    (json) => {
      expect(storedChoices(json)).toEqual({});
    },
  );
});

describe('resolveDisplay', () => {
  it('opens dark, unmoved by a device set to light', () => {
    expect(resolveDisplay(DEFAULT_CHOICES, { ...PLAIN_DEVICE, light: true }).theme).toBe('dark');
  });

  it("follows the device's theme when asked to", () => {
    const choices = { ...DEFAULT_CHOICES, theme: 'auto' as const };
    expect(resolveDisplay(choices, { ...PLAIN_DEVICE, light: true }).theme).toBe('light');
    expect(resolveDisplay(choices, PLAIN_DEVICE).theme).toBe('dark');
  });

  it("follows the device's contrast and motion by default", () => {
    const device = { light: false, moreContrast: true, reducedMotion: true };
    expect(resolveDisplay(DEFAULT_CHOICES, device)).toMatchObject({
      contrast: 'high',
      motion: 'reduced',
    });
  });

  it('puts a choice before the device', () => {
    const choices = {
      ...DEFAULT_CHOICES,
      contrast: 'standard' as const,
      motion: 'full' as const,
    };
    const device = { light: false, moreContrast: true, reducedMotion: true };
    expect(resolveDisplay(choices, device)).toMatchObject({ contrast: 'standard', motion: 'full' });
  });
});

describe('addressWith', () => {
  it('names only what differs from the defaults, keeping the rest of the address', () => {
    const choices = { ...DEFAULT_CHOICES, images: 'off' as const };
    expect(addressWith('https://example.org/?ref=x&theme=light#/thinker/plato', choices)).toBe(
      'https://example.org/?ref=x&images=off#/thinker/plato',
    );
  });
});
