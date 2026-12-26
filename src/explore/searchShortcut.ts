/**
 * Ctrl+K, or ⌘K on a Mac, to go to the search box. Not a single key such as
 * "/": those get in the way of readers who dictate, and would need a setting to
 * turn them off (WCAG 2.1.4).
 */
import { useEffect, type RefObject } from 'react';

type KeyPress = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>;

export function isSearchShortcut({ key, ctrlKey, metaKey, altKey, shiftKey }: KeyPress): boolean {
  return key.toLowerCase() === 'k' && ctrlKey !== metaKey && !altKey && !shiftKey;
}

export function useSearchShortcut(
  input: RefObject<HTMLInputElement | null>,
  isEnabled: boolean,
): void {
  useEffect(() => {
    if (!isEnabled) return;
    const goToSearch = (event: KeyboardEvent) => {
      // A dialog holds the focus until it is closed.
      if (!isSearchShortcut(event) || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      input.current?.focus();
      input.current?.select();
    };
    document.addEventListener('keydown', goToSearch);
    return () => document.removeEventListener('keydown', goToSearch);
  }, [input, isEnabled]);
}

export function isMac(): boolean {
  return /Mac|iPhone|iPad/.test(navigator.userAgent);
}
