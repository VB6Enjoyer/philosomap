/**
 * Saves what is sound of a file that fails its schema, so that one bad line in
 * a thinker's file does not take the thinker, and every relation to them, off the map.
 */
import type { z } from 'zod';

/** Without a readable status, a draft would be published; such a file is left out whole. */
const INDISPENSABLE_FIELD = 'status';

type Path = readonly PropertyKey[];

/**
 * Drops the list item or field each issue is about, then tries once more.
 *
 * @param raw The file's content as parsed from YAML.
 * @returns undefined when what is left is still not a valid entry.
 */
export function salvage<Output>(
  raw: unknown,
  schema: z.ZodType<Output, unknown>,
  issues: readonly z.core.$ZodIssue[],
): Output | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const faulty = issues.flatMap(faultyPaths);
  if (faulty.some(([field]) => field === undefined || field === INDISPENSABLE_FIELD)) {
    return undefined;
  }
  const result = schema.safeParse(withoutPaths(raw, faulty));
  return result.success ? result.data : undefined;
}

/** An unknown field is reported on what holds it, with its name apart. */
function faultyPaths(issue: z.core.$ZodIssue): Path[] {
  if (issue.code !== 'unrecognized_keys') return [issue.path];
  return issue.keys.map((key) => [...issue.path, key]);
}

/** Removes whole items of a list, but of anything else the whole field. */
function withoutPaths(content: object, paths: readonly Path[]): unknown {
  if (Array.isArray(content)) return withoutItems(content, paths);
  return Object.fromEntries(
    Object.entries(content).flatMap(([field, value]) => {
      const within = paths.filter(([first]) => first === field).map((path) => path.slice(1));
      if (within.length === 0) return [[field, value]];
      const isAboutItems = Array.isArray(value) && within.every((path) => path.length > 0);
      return isAboutItems ? [[field, withoutItems(value, within)]] : [];
    }),
  );
}

function withoutItems(items: readonly unknown[], paths: readonly Path[]): unknown[] {
  const faulty = new Set(paths.map(([index]) => index));
  return items.filter((_item, index) => !faulty.has(index));
}
