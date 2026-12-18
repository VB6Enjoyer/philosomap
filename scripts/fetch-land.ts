/**
 * Downloads Natural Earth's 1:110m land polygons (public domain) and writes the
 * outline the geography layout draws to data/geo/land.json. Run it again only
 * to change the outline; the file is committed.
 *
 * Usage: npm run fetch:land
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { landRings } from './geo/land.ts';

const SOURCE_URL =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson';
const OUTPUT_FILE = path.resolve(import.meta.dirname, '..', 'data', 'geo', 'land.json');

try {
  const response = await fetch(SOURCE_URL, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`GET ${SOURCE_URL} failed with HTTP ${response.status}`);
  const rings = landRings(await response.json());
  // One ring per line, so a later change shows as a readable diff.
  const body = rings.map((ring) => `    ${JSON.stringify(ring)}`).join(',\n');
  await mkdir(path.dirname(OUTPUT_FILE), { recursive: true });
  await writeFile(
    OUTPUT_FILE,
    `{\n  "source": "Natural Earth 1:110m land, public domain (naturalearthdata.com)",\n` +
      `  "rings": [\n${body}\n  ]\n}\n`,
  );
  const points = rings.reduce((total, ring) => total + ring.length / 2, 0);
  console.log(`Wrote data/geo/land.json: ${rings.length} rings, ${points} points.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
