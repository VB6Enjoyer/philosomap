/**
 * Downloads Natural Earth's 1:110m land polygons and country borders (public
 * domain) and writes the outlines that the geography layout and the games draw
 * to data/geo/. Run it again only to change them; the files are committed.
 *
 * Usage: npm run fetch:land
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { borderLines, landRings } from './geo/land.ts';

const SOURCE_URL = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson';
const OUTPUT_FOLDER = path.resolve(import.meta.dirname, '..', 'data', 'geo');

try {
  await mkdir(OUTPUT_FOLDER, { recursive: true });
  await writeOutline('ne_110m_land.geojson', landRings, {
    file: 'land.json',
    source: 'Natural Earth 1:110m land, public domain (naturalearthdata.com)',
    key: 'rings',
  });
  await writeOutline('ne_110m_admin_0_boundary_lines_land.geojson', borderLines, {
    file: 'borders.json',
    source: 'Natural Earth 1:110m country borders, public domain (naturalearthdata.com)',
    key: 'lines',
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

async function writeOutline(
  name: string,
  outlineOf: (geoJson: unknown) => number[][],
  { file, source, key }: { file: string; source: string; key: string },
): Promise<void> {
  const url = `${SOURCE_URL}/${name}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`GET ${url} failed with HTTP ${response.status}`);
  const lines = outlineOf(await response.json());
  // One line of the outline per line of the file, so a later change shows as a readable diff.
  const body = lines.map((line) => `    ${JSON.stringify(line)}`).join(',\n');
  await writeFile(
    path.join(OUTPUT_FOLDER, file),
    `{\n  "source": ${JSON.stringify(source)},\n  "${key}": [\n${body}\n  ]\n}\n`,
  );
  const points = lines.reduce((total, line) => total + line.length / 2, 0);
  console.log(`Wrote data/geo/${file}: ${lines.length} ${key}, ${points} points.`);
}
