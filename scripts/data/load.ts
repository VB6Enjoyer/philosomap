/**
 * Reads the YAML files under a data directory and checks each one against its
 * schema. Files that fail are reported and left out of the returned dataset, so
 * one bad file does not hide problems in the others.
 */
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { parse, YAMLParseError } from 'yaml';
import { prettifyError, type z } from 'zod';
import {
  conceptSchema,
  erasFileSchema,
  schoolSchema,
  thinkerSchema,
  tourSchema,
  type Dataset,
  type Thinker,
} from '../../src/data/schema.ts';
import { SMALL_IMAGES_FOLDER } from '../../src/map/portrait.ts';

export interface LoadProblem {
  /** Path relative to the data directory. */
  file: string;
  message: string;
}

export interface LoadResult {
  dataset: Dataset;
  problems: LoadProblem[];
}

const YAML_EXTENSION = '.yaml';

export async function loadDataset(dataDir: string): Promise<LoadResult> {
  const problems: LoadProblem[] = [];
  const eras = (await loadFile(dataDir, 'eras.yaml', erasFileSchema, problems)) ?? [];
  const thinkers = await loadEntityDir(dataDir, 'thinkers', thinkerSchema, problems);
  const schools = await loadEntityDir(dataDir, 'schools', schoolSchema, problems);
  const concepts = await loadEntityDir(dataDir, 'concepts', conceptSchema, problems);
  const tours = await loadEntityDir(dataDir, 'tours', tourSchema, problems);
  problems.push(...findMissingImages(dataDir, thinkers));
  return { dataset: { eras, thinkers, schools, concepts, tours }, problems };
}

/** Loads every file in a directory of one-entity-per-file records. */
async function loadEntityDir<Entity extends { id: string }>(
  dataDir: string,
  dirName: string,
  schema: z.ZodType<Entity, unknown>,
  problems: LoadProblem[],
): Promise<Entity[]> {
  const entities: Entity[] = [];
  for (const fileName of await listFiles(path.join(dataDir, dirName))) {
    const relativePath = path.posix.join(dirName, fileName);
    if (!fileName.endsWith(YAML_EXTENSION)) {
      problems.push({ file: relativePath, message: `expected a ${YAML_EXTENSION} file` });
      continue;
    }
    const entity = await loadFile(dataDir, relativePath, schema, problems);
    if (!entity) continue;
    const expectedId = path.basename(fileName, YAML_EXTENSION);
    if (entity.id !== expectedId) {
      problems.push({
        file: relativePath,
        message: `id "${entity.id}" does not match the file name; expected "${expectedId}"`,
      });
      continue;
    }
    entities.push(entity);
  }
  return entities;
}

async function loadFile<Output>(
  dataDir: string,
  relativePath: string,
  schema: z.ZodType<Output, unknown>,
  problems: LoadProblem[],
): Promise<Output | undefined> {
  let raw: unknown;
  try {
    raw = parse(await readFile(path.join(dataDir, relativePath), 'utf8'));
  } catch (error) {
    if (!(error instanceof YAMLParseError) && !isFileNotFound(error)) throw error;
    problems.push({ file: relativePath, message: error.message });
    return undefined;
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    problems.push({ file: relativePath, message: prettifyError(result.error) });
    return undefined;
  }
  return result.data;
}

/** A missing directory means "no entries yet": git does not keep empty directories. */
async function listFiles(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir)).sort();
  } catch (error) {
    if (isFileNotFound(error)) return [];
    throw error;
  }
}

/** Each portrait needs its full size and the small copy the map draws. */
function findMissingImages(dataDir: string, thinkers: Thinker[]): LoadProblem[] {
  return thinkers.flatMap((thinker) => {
    if (!thinker.image) return [];
    const expected = [
      `images/${thinker.image.file}`,
      `images/${SMALL_IMAGES_FOLDER}/${thinker.image.file}`,
    ];
    return expected
      .filter((file) => !existsSync(path.join(dataDir, file)))
      .map((file) => ({
        file: `thinkers/${thinker.id}${YAML_EXTENSION}`,
        message: `image "${file}" does not exist; npm run fetch:image -- ${thinker.id} downloads it`,
      }));
  });
}

function isFileNotFound(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && (error as NodeJS.ErrnoException).code === 'ENOENT';
}
