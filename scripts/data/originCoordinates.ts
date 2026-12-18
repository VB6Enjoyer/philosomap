/** Records where a thinker's origin is in their YAML file, keeping the rest of it as written. */
import { Document, isMap, parseDocument } from 'yaml';
import type { Coordinates } from '../../src/data/schema.ts';

/** The file's text with `origin.coordinates` set, replacing any already there. */
export function withOriginCoordinates(yamlText: string, coordinates: Coordinates): string {
  const origin = parseDocument(yamlText).get('origin', true);
  if (!isMap(origin) || !origin.range) throw new Error('the thinker file has no origin to locate');
  // Only the origin's own text is replaced: printing the whole document again
  // would rewrap the hand-folded text, so the rest of the file stays byte for byte.
  const [start, valueEnd] = origin.range;
  return (
    yamlText.slice(0, start) + originText(origin.toJSON(), coordinates) + yamlText.slice(valueEnd)
  );
}

/** The origin as one flow mapping, e.g. `{ place: Athens, coordinates: { lat: 1, lon: 2 } }`. */
function originText(origin: Record<string, unknown>, coordinates: Coordinates): string {
  const document = new Document({ ...origin, coordinates });
  if (isMap(document.contents)) document.contents.flow = true;
  // Unfolded: Prettier decides how a long origin wraps.
  return document.toString({ lineWidth: 0 }).trimEnd();
}
