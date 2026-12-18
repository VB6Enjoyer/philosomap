/** Records a portrait in a thinker's YAML file, keeping the rest of it as written. */
import { Document, isMap, isScalar, parseDocument, type Pair } from 'yaml';
import type { Thinker } from '../../src/data/schema.ts';

type ThinkerImage = NonNullable<Thinker['image']>;

/**
 * The file's text with `image` set: in place if one is recorded, otherwise just
 * before `relations` (or at the end), where the schema's field order puts it.
 */
export function withImage(yamlText: string, image: ThinkerImage): string {
  const root = parseDocument(yamlText).contents;
  if (!isMap(root)) throw new Error('the thinker file is not a YAML mapping');

  // Only the image's own text is written: printing the whole document again
  // would rewrap the hand-folded text, so the rest of the file stays byte for byte.
  const imageText = new Document({ image }).toString({ lineWidth: 0 });
  const recorded = root.items.find((pair) => keyIs(pair, 'image'));
  if (recorded) return replacePair(yamlText, recorded, imageText);

  const relations = root.items.find((pair) => keyIs(pair, 'relations'));
  const relationsStart = isScalar(relations?.key) ? relations.key.range?.[0] : undefined;
  if (relationsStart !== undefined) {
    return yamlText.slice(0, relationsStart) + imageText + yamlText.slice(relationsStart);
  }
  const ending = yamlText === '' || yamlText.endsWith('\n') ? '' : '\n';
  return yamlText + ending + imageText;
}

function keyIs(pair: Pair, name: string): boolean {
  return isScalar(pair.key) && pair.key.value === name;
}

/** Swaps a top-level pair's text, from its key to the end of its value, for `pairText`. */
function replacePair(yamlText: string, pair: Pair, pairText: string): string {
  const start = isScalar(pair.key) ? pair.key.range?.[0] : undefined;
  const value = pair.value as { range?: [number, number, number] } | null;
  const end = value?.range?.[1];
  if (start === undefined || end === undefined) {
    throw new Error('the recorded image could not be located in the file');
  }
  // A block value's end takes in its last line break; a flow or scalar value's does not.
  const lineBreak = yamlText.slice(start, end).endsWith('\n') ? '\n' : '';
  return yamlText.slice(0, start) + pairText.trimEnd() + lineBreak + yamlText.slice(end);
}
