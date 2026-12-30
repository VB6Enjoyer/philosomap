import type { GraphIndex } from '../data/graphIndex.ts';
import { usePalette } from '../display/useDisplay.ts';
import { useQuotations } from '../quotations/useQuotations.ts';
import { CitationList } from './CitationList.tsx';
import { ConfidenceTag } from './ConfidenceTag.tsx';
import { EntityLink } from './EntityLink.tsx';
import { groupRelations } from './relations.ts';
import type { DetailsState } from './useDetails.ts';

interface RelationListProps {
  index: GraphIndex;
  entityId: string;
  /** Each relation's note and sources, shown once loaded. */
  details: DetailsState;
}

/** Every relation of one thinker or school, grouped and described from its side. */
export function RelationList({ index, entityId, details }: RelationListProps) {
  const palette = usePalette();
  const quotations = useQuotations();
  const groups = groupRelations(index.graph.edges, entityId);
  const texts = details.status === 'loaded' ? details.details.edges : {};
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
                    style={{ backgroundColor: palette.relations[edge.type] }}
                    aria-hidden="true"
                  />
                  <EntityLink index={index} id={otherId} />
                  <ConfidenceTag confidence={edge.confidence} />
                </div>
                {texts[edge.id] && (
                  <>
                    <p className="relation-note">{texts[edge.id]?.note}</p>
                    <CitationList
                      linkId={edge.id}
                      citations={texts[edge.id]?.sources ?? []}
                      passages={quotations[edge.id]}
                    />
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
