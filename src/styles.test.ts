import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PHONE_MAX_WIDTH_PX } from './menu.ts';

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

  it('hides the map tools on every screen while the menu is closed', () => {
    expect(declarationsOf(STYLES, '.map-menu:not([data-open])')).toMatch(/display:\s*none/);
  });

  it('leaves the Menu button unlit while the tools are open', () => {
    const litRule = selectorLists(STYLES).find((selectors) =>
      selectors.includes(".tool-button[aria-pressed='true']"),
    );
    expect(litRule).not.toContain(".tool-button[aria-expanded='true']");
    expect(litRule).toContain(".tool-button:not(.menu-button)[aria-expanded='true']");
  });

  it('shows the Menu button on every screen', () => {
    const rules = [...STYLES.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    const hidingIt = rules.filter(
      ([, selectors, declarations]) =>
        selectors!.split(',').some((selector) => selector.trim() === '.menu-button') &&
        /display:\s*none/.test(declarations!),
    );

    expect(hidingIt).toEqual([]);
  });

  it('opens the menu as a sheet up to the width menu.ts treats as a phone', () => {
    expect(STYLES).toContain(`@media (max-width: ${PHONE_MAX_WIDTH_PX}px)`);
  });

  it('opens the phone menu as a sheet over the map', () => {
    expect(declarationsOf(PHONE_STYLES, '.map-menu[data-open]')).toMatch(/position:\s*fixed/);
  });

  it('lights a pressed tool button, such as Concepts, like an open one', () => {
    const activeRule = selectorLists(STYLES).find((selectors) =>
      selectors.includes(".tool-button:not(.menu-button)[aria-expanded='true']"),
    );
    expect(activeRule).toContain(".tool-button[aria-pressed='true']");
  });
});
