import { describe, expect, it } from 'vitest';
import { DEFAULT_DISPLAY, applyDisplay, currentDisplay } from './current.ts';

function pageRoot(): HTMLElement {
  return { dataset: {} } as HTMLElement;
}

describe('currentDisplay', () => {
  it('reads back what was applied', () => {
    const root = pageRoot();
    const display = { ...DEFAULT_DISPLAY, theme: 'light', images: 'off' } as const;
    applyDisplay(display, root);
    expect(currentDisplay(root)).toEqual(display);
  });

  it('is the default before anything was applied', () => {
    expect(currentDisplay(pageRoot())).toEqual(DEFAULT_DISPLAY);
  });
});
