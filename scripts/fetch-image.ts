/**
 * Downloads a public-domain or CC0 portrait of a thinker from Wikimedia Commons
 * and records it, with its credit, in the thinker's file.
 *
 * Usage: npm run fetch:image -- <thinker-id> [--file "<Commons file name>"]
 *   --file  the Commons file to use; defaults to the image on the thinker's Wikidata item
 *
 * Saves a thumbnail to data/images/<thinker-id>.<ext> and sets `image` in
 * data/thinkers/<thinker-id>.yaml, replacing any portrait already there.
 * Refuses files under any other license. Exits with status 1 on failure.
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { formatYaml } from './data/formatYaml.ts';
import { parse } from 'yaml';
import { thinkerSchema } from '../src/data/schema.ts';
import { fetchImageInfo } from './commons/client.ts';
import {
  creditLine,
  extensionFor,
  freeLicense,
  licenseName,
  normalizeFileName,
} from './commons/imageInfo.ts';
import { withImage } from './commons/thinkerFile.ts';
import { get } from './wikimedia/http.ts';
import { fetchEntity } from './wikidata/client.ts';
import { firstString, PROPERTY } from './wikidata/entity.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const THINKERS_DIR = path.join(ROOT_DIR, 'data', 'thinkers');
const IMAGES_DIR = path.join(ROOT_DIR, 'data', 'images');
/** A 256-pixel thumbnail is far smaller; anything bigger is not what we asked for. */
const MAX_IMAGE_BYTES = 1_000_000;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { file: { type: 'string' } },
});

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

async function main(): Promise<void> {
  const thinkerId = positionals[0];
  if (!thinkerId) throw new Error('Usage: npm run fetch:image -- <thinker-id> [--file "<name>"]');
  const thinkerFile = path.join(THINKERS_DIR, `${thinkerId}.yaml`);
  if (!existsSync(thinkerFile)) throw new Error(`data/thinkers/${thinkerId}.yaml does not exist.`);
  const yamlText = await readFile(thinkerFile, 'utf8');
  const parsed = thinkerSchema.safeParse(parse(yamlText));
  if (!parsed.success)
    throw new Error(`data/thinkers/${thinkerId}.yaml is invalid; run npm run check:data.`);

  const fileName = normalizeFileName(
    values.file ?? (await wikidataImage(parsed.data.wikidata, thinkerId)),
  );
  console.log(`Fetching File:${fileName} from Wikimedia Commons…`);
  const info = await fetchImageInfo(fileName);
  const license = freeLicense(info.extmetadata);
  if (!license) {
    throw new Error(
      `File:${fileName} is licensed ${licenseName(info.extmetadata)}; only public-domain and CC0 ` +
        `images may be used. Find another on ${info.descriptionurl} and pass --file.`,
    );
  }

  const { bytes, extension } = await download(info.thumburl);
  const imageFile = `${thinkerId}.${extension}`;
  await mkdir(IMAGES_DIR, { recursive: true });
  await removeOtherFormats(thinkerId, imageFile);
  await writeFile(path.join(IMAGES_DIR, imageFile), bytes);

  const image = {
    file: imageFile,
    source: info.descriptionurl,
    license,
    credit: creditLine(info.extmetadata),
  };
  const updated = await formatYaml(withImage(yamlText, image), thinkerFile);
  await writeFile(thinkerFile, updated);
  console.log(
    `Saved data/images/${imageFile} (${Math.round(bytes.length / 1024)} kB, ${license}) and ` +
      `recorded it in data/thinkers/${thinkerId}.yaml.\nCredit: ${image.credit}\n` +
      'Check that it is a portrait of the right person, then run npm run check:data.',
  );
}

/** The Commons file name on the thinker's Wikidata item (property P18). */
async function wikidataImage(wikidata: string | undefined, thinkerId: string): Promise<string> {
  if (!wikidata) {
    throw new Error(`${thinkerId} has no wikidata ID; add one or pass --file "<Commons file>".`);
  }
  const fileName = firstString(await fetchEntity(wikidata), PROPERTY.image);
  if (!fileName) throw new Error(`${wikidata} has no image on Wikidata; pass --file "<name>".`);
  return fileName;
}

async function download(url: string): Promise<{ bytes: Buffer; extension: string }> {
  const response = await get(url);
  const extension = extensionFor(response.headers.get('content-type'));
  if (!extension) {
    throw new Error(
      `${url} is not a JPEG, PNG or WebP image (${response.headers.get('content-type')}).`,
    );
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_IMAGE_BYTES)
    throw new Error(`${url} is unexpectedly large (${bytes.length} bytes).`);
  return { bytes, extension };
}

/** A new portrait may change format; the old file would linger unused. */
async function removeOtherFormats(thinkerId: string, keep: string): Promise<void> {
  for (const extension of ['jpg', 'png', 'webp']) {
    const file = `${thinkerId}.${extension}`;
    if (file !== keep) await rm(path.join(IMAGES_DIR, file), { force: true });
  }
}
