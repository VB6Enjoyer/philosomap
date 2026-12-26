import type { Ref } from 'react';
import type { ConceptRole, Era, RelationType } from './data/schema.ts';
import { usePalette } from './display/useDisplay.ts';
import { eraColorIn } from './map/palettes.ts';
import { CONCEPT_ROLE_STYLES, CONFIDENCE_LEGEND, RELATION_STYLES } from './map/theme.ts';
import type { NodeSizing } from './view.ts';

const LINE_LENGTH = 28;

const SIZE_MEANINGS: Record<NodeSizing, string> = {
  rank: 'Larger circles are more canonical thinkers.',
  influence: 'Larger circles taught or influenced more of the thinkers shown.',
};

/** Key to the map's colours and line styles, and to the concepts when they are drawn. */
export function Legend({
  eras,
  sizing,
  concepts,
  maxHeight,
  ref,
}: {
  eras: Era[];
  sizing: NodeSizing;
  concepts: boolean;
  /** Tallest it may be, scrolling beyond it; null hides it, undefined sets no limit. */
  maxHeight: number | null | undefined;
  ref?: Ref<HTMLDetailsElement>;
}) {
  const palette = usePalette();
  return (
    <details
      ref={ref}
      className="legend"
      open
      hidden={maxHeight === null}
      style={maxHeight ? { maxHeight } : undefined}
    >
      <summary>Legend</summary>
      <h2>Relations</h2>
      <ul>
        {Object.entries(RELATION_STYLES).map(([type, style]) => (
          <li key={type}>
            <LineSample color={palette.relations[type as RelationType]} />
            {style.label}
          </li>
        ))}
      </ul>
      {concepts && (
        <>
          <h2>Concepts</h2>
          <ul>
            <li>
              <span className="concept-square" style={{ backgroundColor: palette.concept }} />
              An idea, among its thinkers
            </li>
            {Object.entries(CONCEPT_ROLE_STYLES).map(([role, style]) => (
              <li key={role}>
                <LineSample color={palette.roles[role as ConceptRole]} />
                {style.label}
              </li>
            ))}
          </ul>
        </>
      )}
      <h2>Certainty</h2>
      <ul>
        {CONFIDENCE_LEGEND.map((style) => (
          <li key={style.label}>
            <LineSample color="var(--text-soft)" dash={style.dash} gap={style.gap} />
            {style.label}
          </li>
        ))}
      </ul>
      <h2>Size</h2>
      <p className="legend-note">{SIZE_MEANINGS[sizing]}</p>
      <h2>Era</h2>
      <ul>
        {eras.map((era, position) => (
          <li key={era.id}>
            <span className="era-dot" style={{ backgroundColor: eraColorIn(palette, position) }} />
            {era.name}
          </li>
        ))}
      </ul>
    </details>
  );
}

function LineSample({ color, dash = 1, gap = 0 }: { color: string; dash?: number; gap?: number }) {
  return (
    <svg width={LINE_LENGTH} height="8" aria-hidden="true" className="line-sample">
      <line
        x1="0"
        y1="4"
        x2={LINE_LENGTH}
        y2="4"
        stroke={color}
        strokeWidth="2"
        strokeDasharray={gap > 0 ? `${dash} ${gap}` : undefined}
      />
    </svg>
  );
}
