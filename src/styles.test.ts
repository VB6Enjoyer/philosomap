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

describe('styles.css', () => {
  it('lights a pressed tool button, such as Concepts, like an open one', () => {
    const activeRule = selectorLists(STYLES).find((selectors) =>
      selectors.includes(".tool-button[aria-expanded='true']"),
    );
    expect(activeRule).toContain(".tool-button[aria-pressed='true']");
  });
});
