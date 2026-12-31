/**
 * Reads the YAML files under a data directory and checks each one against its
 * schema. What fails is reported and left out of the returned dataset, whether a
 * whole file, a field of it or a portrait, so one bad file does not hide problems
 * in the others.
 */
import { existsSync, readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'yaml';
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
import { imageFault } from '../images/fault.ts';
import { salvage } from './salvage.ts';

export interface LoadProblem {
  /** Path relative to the data directory. */
  file: string;
  message: string;
}

export interface LoadResult {
  dataset: Dataset;
  problems: LoadProblem[];
  /** How many entries there should be: one for each file, sound or not. */
  fileCount: number;
}

const YAML_EXTENSION = '.yaml';
/** Fails on bytes that are not UTF-8, which would otherwise show as question marks. */
const UTF8 = new TextDecoder('utf-8', { fatal: true });

export async function loadDataset(dataDir: string): Promise<LoadResult> {
  const problems: LoadProblem[] = [];
  const fileCounts = await Promise.all(
    ['thinkers', 'schools', 'concepts', 'tours'].map(
      async (dirName) => (await listFiles(path.join(dataDir, dirName))).length,
    ),
  );
  const eras = (await loadFile(dataDir, 'eras.yaml', erasFileSchema, problems)) ?? [];
  const thinkers = await loadEntityDir(dataDir, 'thinkers', thinkerSchema, problems);
  const schools = await loadEntityDir(dataDir, 'schools', schoolSchema, problems);
  const concepts = await loadEntityDir(dataDir, 'concepts', conceptSchema, problems);
  const tours = await loadEntityDir(dataDir, 'tours', tourSchema, problems);
  return {
    dataset: {
      eras,
      thinkers: thinkers.map((thinker) => withSoundImage(dataDir, thinker, problems)),
      schools,
      concepts,
      tours,
    },
    problems,
    fileCount: fileCounts.reduce((total, count) => total + count, 0),
  };
}

/** Loads every file in a directory of one-entity-per-file records. */
export async function loadEntityDir<Entity extends { id: string }>(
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
    raw = parse(UTF8.decode(await readFile(path.join(dataDir, relativePath))));
  } catch (error) {
    // Whatever is wrong with one file (its YAML, its encoding, a folder in its place) stays its own.
    const message = error instanceof Error ? error.message : String(error);
    problems.push({ file: relativePath, message });
    return undefined;
  }
  const result = schema.safeParse(raw);
  if (result.success) return result.data;
  problems.push({ file: relativePath, message: prettifyError(result.error) });
  return salvage(raw, schema, result.error.issues);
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

/** The thinker without their portrait when it, or the small copy the map draws, cannot be shown. */
function withSoundImage(dataDir: string, thinker: Thinker, problems: LoadProblem[]): Thinker {
  const { image, ...withoutImage } = thinker;
  if (!image) return thinker;
  const files = [`images/${image.file}`, `images/${SMALL_IMAGES_FOLDER}/${image.file}`];
  const faults = files.flatMap((file) => {
    const fault = findImageFault(path.join(dataDir, file));
    return fault ? [`image "${file}" ${fault}`] : [];
  });
  if (faults.length === 0) return thinker;
  problems.push(
    ...faults.map((fault) => ({
      file: `thinkers/${thinker.id}${YAML_EXTENSION}`,
      message: `${fault}; npm run fetch:image -- ${thinker.id} downloads it`,
    })),
  );
  return withoutImage;
}

function findImageFault(filePath: string): string | undefined {
  if (!existsSync(filePath)) return 'does not exist';
  try {
    return imageFault(filePath, readFileSync(filePath));
  } catch (error) {
    return `cannot be read (${error instanceof Error ? error.message : String(error)})`;
  }
}

function isFileNotFound(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && (error as NodeJS.ErrnoException).code === 'ENOENT';
}
