import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { buildDisplayScript } from './browserScripts.ts';

it('builds a plain script that sets the options of the address on the page', async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'display-script-'));
  try {
    const file = path.join(folder, 'display-options.js');
    await buildDisplayScript(file);
    const root = { dataset: {} };
    const window = {
      location: { href: 'https://example.org/?images=off' },
      matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    };
    const document = {
      documentElement: root,
      addEventListener: () => {},
      dispatchEvent: () => {},
    };
    // As a script and not a module, which could not run before the page is drawn.
    runInNewContext(await readFile(file, 'utf8'), {
      window,
      document,
      URL,
      URLSearchParams,
      Event,
    });
    expect(root.dataset).toMatchObject({ images: 'off', theme: 'dark' });
  } finally {
    await rm(folder, { recursive: true });
  }
});
