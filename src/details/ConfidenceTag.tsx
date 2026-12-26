import type { Confidence } from '../data/schema.ts';
import { CONFIDENCE_STYLES } from '../map/theme.ts';

/** How sure a relation is. Read aloud, the word alone would run on from the name before it. */
export function ConfidenceTag({ confidence }: { confidence: Confidence }) {
  return (
    <span className={`confidence confidence-${confidence}`}>
      <span className="visually-hidden">, certainty: </span>
      {CONFIDENCE_STYLES[confidence].label}
    </span>
  );
}
