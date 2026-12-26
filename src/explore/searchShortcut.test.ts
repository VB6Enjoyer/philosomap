import { describe, expect, it } from 'vitest';
import { isSearchShortcut } from './searchShortcut.ts';

const PLAIN = { key: 'k', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false };

describe('isSearchShortcut', () => {
  it('takes Ctrl+K and ⌘K, with Caps Lock on too', () => {
    expect(isSearchShortcut({ ...PLAIN, ctrlKey: true })).toBe(true);
    expect(isSearchShortcut({ ...PLAIN, metaKey: true })).toBe(true);
    expect(isSearchShortcut({ ...PLAIN, key: 'K', ctrlKey: true })).toBe(true);
  });

  it('leaves typing and the browser’s own shortcuts alone', () => {
    expect(isSearchShortcut(PLAIN)).toBe(false);
    expect(isSearchShortcut({ ...PLAIN, ctrlKey: true, shiftKey: true })).toBe(false);
    expect(isSearchShortcut({ ...PLAIN, key: 'l', ctrlKey: true })).toBe(false);
  });
});
