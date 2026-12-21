import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const STYLES = readFileSync(resolve(import.meta.dirname, 'styles.css'), 'utf8');

/** The selectors of every rule, each rule's list split at its commas. */
function selectorLists(css: string): string[][] {
  return [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{[^{}]*\}/g)].map((match) =>
    match[1]!.split(',').map((selector) => selector.trim()),
  );
}

/** The declarations of the rule whose selector list is exactly `selector`, in `css`. */
function declarationsOf(css: string, selector: string): string | undefined {
  const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  return rules.find((match) => match[1]!.trim() === selector)?.[2];
}

/** The rules inside the phone-width media query. */
const PHONE_STYLES = STYLES.slice(STYLES.indexOf('@media (max-width: 640px)'));

describe('styles.css', () => {
  it('leaves the map tools in the controls on wide screens', () => {
    expect(declarationsOf(STYLES, '.map-menu')).toMatch(/display:\s*contents/);
  });

  it('folds the map tools into a menu on phones until it is opened', () => {
    expect(declarationsOf(PHONE_STYLES, '.map-menu:not([data-open])')).toMatch(/display:\s*none/);
    expect(declarationsOf(PHONE_STYLES, '.menu-button')).toMatch(/display:\s*block/);
  });

  it('opens the phone menu as a sheet over the map', () => {
    expect(declarationsOf(PHONE_STYLES, '.map-menu[data-open]')).toMatch(/position:\s*fixed/);
  });

  it('lights a pressed tool button, such as Concepts, like an open one', () => {
    const activeRule = selectorLists(STYLES).find((selectors) =>
      selectors.includes(".tool-button[aria-expanded='true']"),
    );
    expect(activeRule).toContain(".tool-button[aria-pressed='true']");
  });
});
