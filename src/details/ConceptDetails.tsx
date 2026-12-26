import type { GraphIndex } from '../data/graphIndex.ts';
import type { MapConcept } from '../data/schema.ts';
import { ConceptLinkList } from './ConceptLinkList.tsx';
import { groupConceptLinks } from './conceptLinks.ts';
import { DetailsNotice } from './DetailsNotice.tsx';
import { EntryActions } from './EntryActions.tsx';
import { SourcingNote } from './SourcingNote.tsx';
import type { DetailsState } from './useDetails.ts';

interface ConceptDetailsProps {
  index: GraphIndex;
  concept: MapConcept;
  details: DetailsState;
}

export function ConceptDetails({ index, concept, details }: ConceptDetailsProps) {
  const text = details.status === 'loaded' ? details.details.concepts[concept.id] : undefined;
  const groups = groupConceptLinks(index.graph.conceptLinks, concept.id);

  return (
    <article className="details">
      <header className="details-header">
        <div>
          <p className="eyebrow">Concept</p>
          <h2>{concept.name}</h2>
          {concept.alt_names.length > 0 && (
            <p className="native-name">Also {concept.alt_names.join(', ')}</p>
          )}
        </div>
      </header>

      <EntryActions
        index={index}
        details={details}
        kind="concept"
        id={concept.id}
        name={concept.name}
      />

      {concept.fields.length > 0 && (
        <ul className="tags" aria-label="Fields">
          {concept.fields.map((field) => (
            <li key={field}>{field.replaceAll('-', ' ')}</li>
          ))}
        </ul>
      )}

      <DetailsNotice details={details} />
      {text && <p className="summary">{text.summary}</p>}
      <SourcingNote
        index={index}
        entry={{ kind: 'concept', id: concept.id, name: concept.name }}
        details={details}
      />

      <ConceptLinkList index={index} title="Thinkers" groups={groups} details={details} />
    </article>
  );
}
