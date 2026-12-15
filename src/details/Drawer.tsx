import { useEffect, type Ref } from 'react';
import type { GraphIndex } from '../data/graphIndex.ts';
import type { Selection } from '../route.ts';
import { SchoolDetails } from './SchoolDetails.tsx';
import { ThinkerDetails } from './ThinkerDetails.tsx';

interface DrawerProps {
  index: GraphIndex;
  selection: Selection;
  onClose: () => void;
  ref?: Ref<HTMLElement>;
}

/** Side panel with everything known about the selected thinker or school. */
export function Drawer({ index, selection, onClose, ref }: DrawerProps) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <aside ref={ref} className="drawer" aria-label="Details">
      <button type="button" className="drawer-close" onClick={onClose} aria-label="Close details">
        ×
      </button>
      <DrawerContent index={index} selection={selection} />
    </aside>
  );
}

function DrawerContent({ index, selection }: { index: GraphIndex; selection: Selection }) {
  if (selection.kind === 'thinker') {
    const thinker = index.thinkers.get(selection.id);
    if (thinker) return <ThinkerDetails key={thinker.id} index={index} thinker={thinker} />;
  } else {
    const school = index.schools.get(selection.id);
    if (school) return <SchoolDetails key={school.id} index={index} school={school} />;
  }
  return (
    <p className="not-found">
      There is no {selection.kind} called “{selection.id}” on the map.
    </p>
  );
}
