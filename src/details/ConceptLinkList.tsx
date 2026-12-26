import type { GraphIndex } from '../data/graphIndex.ts';
import { usePalette } from '../display/useDisplay.ts';
import { CONFIDENCE_STYLES } from '../map/theme.ts';
import type { ConceptLinkGroup } from './conceptLinks.ts';
import { EntityLink } from './EntityLink.tsx';
import type { DetailsState } from './useDetails.ts';

interface ConceptLinkListProps {
  index: GraphIndex;
  title: string;
  groups: ConceptLinkGroup[];
  /** Each link's note and sources, shown once loaded. */
  details: DetailsState;
}

/** Links between thinkers and concepts, grouped by role, laid out like the relation list. */
export function ConceptLinkList({ index, title, groups, details }: ConceptLinkListProps) {
  const palette = usePalette();
  const texts = details.status === 'loaded' ? details.details.conceptLinks : {};
  if (groups.length === 0) return null;

  return (
    <section>
      <h3>{title}</h3>
      {groups.map((group) => (
        <div key={group.role} className="relation-group">
          <h4>{group.label}</h4>
          <ul>
            {group.entries.map(({ otherId, link }) => (
              <li key={link.id} className="relation">
                <div className="relation-heading">
                  <span
                    className="relation-swatch"
                    style={{ backgroundColor: palette.roles[link.role] }}
                    aria-hidden="true"
                  />
                  <EntityLink index={index} id={otherId} />
                  <span className={`confidence confidence-${link.confidence}`}>
                    {CONFIDENCE_STYLES[link.confidence].label}
                  </span>
                </div>
                {texts[link.id] && (
                  <>
                    <p className="relation-note">{texts[link.id]?.note}</p>
                    <p className="relation-sources">{texts[link.id]?.sources.join('; ')}</p>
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
