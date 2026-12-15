import type { GraphIndex } from '../data/graphIndex.ts';
import { CONFIDENCE_STYLES, RELATION_STYLES } from '../map/theme.ts';
import { EntityLink } from './EntityLink.tsx';
import { groupRelations } from './relations.ts';

/** Every relation of one thinker or school, grouped and described from its side. */
export function RelationList({ index, entityId }: { index: GraphIndex; entityId: string }) {
  const groups = groupRelations(index.graph.edges, entityId);
  if (groups.length === 0) return null;

  return (
    <section>
      <h3>Relations</h3>
      {groups.map((group) => (
        <div key={group.label} className="relation-group">
          <h4>{group.label}</h4>
          <ul>
            {group.entries.map(({ otherId, edge }) => (
              <li key={edge.id} className="relation">
                <div className="relation-heading">
                  <span
                    className="relation-swatch"
                    style={{ backgroundColor: RELATION_STYLES[edge.type].color }}
                    aria-hidden="true"
                  />
                  <EntityLink index={index} id={otherId} />
                  <span className={`confidence confidence-${edge.confidence}`}>
                    {CONFIDENCE_STYLES[edge.confidence].label}
                  </span>
                </div>
                <p className="relation-note">{edge.note}</p>
                <p className="relation-sources">{edge.sources.join('; ')}</p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
