import type { ThinkerKind } from '../data/schema.ts';

/** A kind as readers see it: `religious-leader` reads "Religious leader". */
export function kindLabel(kind: ThinkerKind): string {
  return kind[0]!.toUpperCase() + kind.slice(1).replaceAll('-', ' ');
}
