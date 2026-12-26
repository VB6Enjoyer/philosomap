import type { GraphIndex } from '../data/graphIndex.ts';
import type { EntityKind } from '../route.ts';
import { SearchBox } from './SearchBox.tsx';

const THINKERS_ONLY: readonly EntityKind[] = ['thinker'];

interface ThinkerPickerProps {
  index: GraphIndex;
  /** What the thinker is picked as, such as "From". */
  label: string;
  /** The thinker picked, or null to ask for one. */
  id: string | null;
  onPick: (id: string) => void;
  onClear: () => void;
}

/** One thinker of a pair: a search box until they are picked, then their name. */
export function ThinkerPicker({ index, label, id, onPick, onClear }: ThinkerPickerProps) {
  const name = id ? index.thinkers.get(id)?.name : undefined;
  return (
    <div className="path-end">
      <span className="path-end-label">{label}</span>
      {name ? (
        <span className="path-end-picked">
          {name}
          <button
            type="button"
            className="text-button"
            onClick={onClear}
            aria-label={`Clear ${label}`}
          >
            ×
          </button>
        </span>
      ) : (
        <SearchBox
          index={index}
          label={`${label} thinker`}
          placeholder="Thinker…"
          kinds={THINKERS_ONLY}
          onPick={(result) => onPick(result.id)}
        />
      )}
    </div>
  );
}
