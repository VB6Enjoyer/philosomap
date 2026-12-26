/** Bundles the plain scripts that pages load beside, or without, the map's app. */
import path from 'node:path';
import { build } from 'vite';

const SOURCE_DIR = path.resolve(import.meta.dirname, '..', 'src');

/** Applies the reader's display options; the map and every text page load it. */
export function buildDisplayScript(outputFile: string): Promise<void> {
  return buildScript(path.join(SOURCE_DIR, 'display', 'boot.ts'), outputFile);
}

/** Makes the buttons on the text pages work. */
export function buildPageToolsScript(outputFile: string): Promise<void> {
  return buildScript(path.join(SOURCE_DIR, 'pageTools.ts'), outputFile);
}

/** Writes the script to `outputFile`, leaving what else is in its folder. */
async function buildScript(entry: string, outputFile: string): Promise<void> {
  await build({
    configFile: false,
    publicDir: false,
    logLevel: 'warn',
    build: {
      outDir: path.dirname(outputFile),
      emptyOutDir: false,
      lib: {
        entry,
        // Not a module: browsers put modules off until the page has been read, and drawn.
        formats: ['iife'],
        name: path.basename(entry, '.ts'),
        fileName: () => path.basename(outputFile),
      },
    },
  });
}
