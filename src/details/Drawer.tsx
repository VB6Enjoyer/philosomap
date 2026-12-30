import { useEffect, type Ref } from 'react';
import type { GraphIndex } from '../data/graphIndex.ts';
import { ErrorBoundary } from '../ErrorBoundary.tsx';
import { isPassageOpen } from '../quotations/openPassage.ts';
import type { Selection } from '../route.ts';
import { textPagePath } from '../textPages.ts';
import { ConceptDetails } from './ConceptDetails.tsx';
import { SchoolDetails } from './SchoolDetails.tsx';
import { ThinkerDetails } from './ThinkerDetails.tsx';
import type { DetailsState } from './useDetails.ts';

interface DrawerProps {
  index: GraphIndex;
  selection: Selection;
  details: DetailsState;
  onClose: () => void;
  /** Opens the suggestion form for a new relation of this thinker. */
  onSuggestRelation: (thinker: string) => void;
  /** Opens the comparison of this thinker with another, yet to be picked. */
  onCompare: (thinker: string) => void;
  ref?: Ref<HTMLElement>;
}

/** Side panel with everything known about the selected thinker, school or concept. */
export function Drawer({
  index,
  selection,
  details,
  onClose,
  onSuggestRelation,
  onCompare,
  ref,
}: DrawerProps) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPassageOpen()) onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <aside ref={ref} className="drawer" aria-label="Details">
      <button type="button" className="drawer-close" onClick={onClose} aria-label="Close details">
        ×
      </button>
      <ErrorBoundary
        key={`${selection.kind}/${selection.id}`}
        fallback={
          <p className="details-notice" role="alert">
            This entry can’t be shown here. Try <a href={textPagePath(selection)}>its text page</a>.
          </p>
        }
      >
        <DrawerContent
          index={index}
          selection={selection}
          details={details}
          onSuggestRelation={onSuggestRelation}
          onCompare={onCompare}
        />
      </ErrorBoundary>
    </aside>
  );
}

function DrawerContent({
  index,
  selection,
  details,
  onSuggestRelation,
  onCompare,
}: Omit<DrawerProps, 'onClose' | 'ref'>) {
  if (selection.kind === 'thinker') {
    const thinker = index.thinkers.get(selection.id);
    if (thinker)
      return (
        <ThinkerDetails
          key={thinker.id}
          index={index}
          thinker={thinker}
          details={details}
          onSuggestRelation={() => onSuggestRelation(thinker.id)}
          onCompare={() => onCompare(thinker.id)}
        />
      );
  } else if (selection.kind === 'school') {
    const school = index.schools.get(selection.id);
    if (school)
      return <SchoolDetails key={school.id} index={index} school={school} details={details} />;
  } else {
    const concept = index.concepts.get(selection.id);
    if (concept)
      return <ConceptDetails key={concept.id} index={index} concept={concept} details={details} />;
  }
  return (
    <p className="not-found">
      There is no {selection.kind} called “{selection.id}” on the map.
    </p>
  );
}
