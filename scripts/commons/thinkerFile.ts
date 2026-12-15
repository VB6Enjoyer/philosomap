/** Records a portrait in a thinker's YAML file, keeping its comments and layout. */
import { type Document, isMap, isScalar, parseDocument } from 'yaml';
import type { Thinker } from '../../src/data/schema.ts';

type ThinkerImage = NonNullable<Thinker['image']>;

/**
 * The file's text with `image` set: in place if one is recorded, otherwise just
 * before `relations` (or at the end), where the schema's field order puts it.
 */
export function withImage(yamlText: string, image: ThinkerImage): string {
  // Widened from Document.Parsed so that new, unparsed nodes can be added.
  const document: Document = parseDocument(yamlText);
  const root = document.contents;
  if (!isMap(root)) throw new Error('the thinker file is not a YAML mapping');

  const node = document.createNode(image);
  if (root.has('image')) {
    root.set('image', node);
    return document.toString({ lineWidth: 100 });
  }
  const pair = document.createPair('image', node);
  const relationsIndex = root.items.findIndex(
    (item) => isScalar(item.key) && item.key.value === 'relations',
  );
  if (relationsIndex === -1) root.items.push(pair);
  else root.items.splice(relationsIndex, 0, pair);
  return document.toString({ lineWidth: 100 });
}
