import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Where the map and the games start (see index.html and games/index.html). */
const APP_ENTRIES = ['main.tsx', 'games/main.tsx'];

/**
 * Packages the build scripts use that the browser must not download. Zod alone
 * added about a tenth to the app's JavaScript, and graph.json is validated
 * when it is built, not when it is loaded.
 */
const BUILD_ONLY_PACKAGES = ['zod', 'yaml'];

/** `import … from '…'` and `export … from '…'`, across lines. */
const IMPORT_PATTERN = /(?:^|\n)\s*(import|export)\s+([^;]*?)\s+from\s+['"]([^'"]+)['"]/g;

describe('the browser app', () => {
  it.each(APP_ENTRIES)('never loads packages only the build scripts need from %s', (entry) => {
    const loaded = packagesLoadedFrom(resolve(import.meta.dirname, entry));
    for (const name of BUILD_ONLY_PACKAGES) expect(loaded).not.toContain(name);
  });
});

/** Packages reached from a module through imports that survive compilation. */
function packagesLoadedFrom(entry: string): Set<string> {
  const packages = new Set<string>();
  const visited = new Set<string>();
  const pending = [entry];
  for (let file = pending.pop(); file; file = pending.pop()) {
    if (visited.has(file)) continue;
    visited.add(file);
    for (const specifier of runtimeImports(readFileSync(file, 'utf8'))) {
      if (specifier.startsWith('.')) pending.push(resolve(dirname(file), specifier));
      else packages.add(specifier);
    }
  }
  return packages;
}

/** Specifiers of the imports that are not erased as type-only. */
function runtimeImports(source: string): string[] {
  const specifiers: string[] = [];
  for (const [, , clause = '', specifier = ''] of source.matchAll(IMPORT_PATTERN)) {
    if (!isTypeOnly(clause)) specifiers.push(specifier);
  }
  return specifiers;
}

function isTypeOnly(clause: string): boolean {
  if (clause.startsWith('type ')) return true;
  const named = /^\{([^}]*)\}$/.exec(clause.trim());
  if (!named) return false;
  const names = (named[1] ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
  return names.length > 0 && names.every((name) => name.startsWith('type '));
}
