import type { Ref } from 'react';
import type { Era } from './data/schema.ts';
import { CONFIDENCE_LEGEND, RELATION_STYLES, eraColor } from './map/theme.ts';
import type { NodeSizing } from './view.ts';

const LINE_LENGTH = 28;

const SIZE_MEANINGS: Record<NodeSizing, string> = {
  rank: 'Larger circles are more canonical thinkers.',
  influence: 'Larger circles taught or influenced more of the thinkers shown.',
};

/** Key to the map's colours and line styles. */
export function Legend({
  eras,
  sizing,
  ref,
}: {
  eras: Era[];
  sizing: NodeSizing;
  ref?: Ref<HTMLDetailsElement>;
}) {
  return (
    <details ref={ref} className="legend" open>
      <summary>Legend</summary>
      <h4>Relations</h4>
      <ul>
        {Object.entries(RELATION_STYLES).map(([type, style]) => (
          <li key={type}>
            <LineSample color={style.color} />
            {style.label}
          </li>
        ))}
      </ul>
      <h4>Certainty</h4>
      <ul>
        {CONFIDENCE_LEGEND.map((style) => (
          <li key={style.label}>
            <LineSample color="#c9c6bf" dash={style.dash} gap={style.gap} />
            {style.label}
          </li>
        ))}
      </ul>
      <h4>Size</h4>
      <p className="legend-note">{SIZE_MEANINGS[sizing]}</p>
      <h4>Era</h4>
      <ul>
        {eras.map((era, position) => (
          <li key={era.id}>
            <span className="era-dot" style={{ backgroundColor: eraColor(position) }} />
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
