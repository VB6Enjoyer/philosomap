/** Bundles src/display/boot.ts into the one plain script that the map and every text page load. */
import path from 'node:path';
import { build } from 'vite';

const ENTRY = path.resolve(import.meta.dirname, '..', 'src', 'display', 'boot.ts');

/** Writes the script to `outputFile`, leaving what else is in its folder. */
export async function buildDisplayScript(outputFile: string): Promise<void> {
  await build({
    configFile: false,
    publicDir: false,
    logLevel: 'warn',
    build: {
      outDir: path.dirname(outputFile),
      emptyOutDir: false,
      lib: {
        entry: ENTRY,
        // Not a module: browsers put modules off until the page has been read, and drawn.
        formats: ['iife'],
        name: 'displayOptions',
        fileName: () => path.basename(outputFile),
      },
    },
  });
}
