import { describe, expect, it } from 'vitest';
import { menuIsSheet, menuStartsOpen } from './menu.ts';

describe('menuStartsOpen', () => {
  it('shows the tools at first on a laptop 1024 pixels wide or more', () => {
    expect(menuStartsOpen(1024)).toBe(true);
    expect(menuStartsOpen(1440)).toBe(true);
  });

  it('hides the tools at first on a screen narrower than 1024 pixels', () => {
    expect(menuStartsOpen(1023)).toBe(false);
    expect(menuStartsOpen(768)).toBe(false);
  });

  it('hides the tools at first on a phone', () => {
    expect(menuStartsOpen(390)).toBe(false);
  });
});

describe('menuIsSheet', () => {
  it('opens the menu as a sheet on a phone', () => {
    expect(menuIsSheet(390)).toBe(true);
    expect(menuIsSheet(640)).toBe(true);
  });

  it('shows the menu in place on a tablet or wider', () => {
    expect(menuIsSheet(641)).toBe(false);
    expect(menuIsSheet(1024)).toBe(false);
  });
});
