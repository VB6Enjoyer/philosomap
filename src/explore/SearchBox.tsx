import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { GraphIndex } from '../data/graphIndex.ts';
import type { EntityKind } from '../route.ts';
import { isMac, useSearchShortcut } from './searchShortcut.ts';
import { searchEntities, type SearchResult } from './search.ts';
import type { FoundIn, TextIndex } from './textIndex.ts';
import './search.css';

const FOUND_LABELS: Record<FoundIn, string> = { work: 'Work', idea: 'Idea' };

interface SearchBoxProps {
  index: GraphIndex;
  label: string;
  placeholder: string;
  onPick: (result: SearchResult) => void;
  kinds?: readonly EntityKind[];
  /** Thinkers' works and key ideas, to search those too. */
  texts?: TextIndex;
  /** Keeps the picked name in the box (for pickers) instead of clearing it (for search). */
  keepPickedName?: boolean;
  /** Whether Ctrl+K, or ⌘K on a Mac, goes to this box from anywhere on the page. */
  hasShortcut?: boolean;
}

/** A text box that suggests thinkers, schools and concepts as you type (ARIA combobox pattern). */
export function SearchBox({
  index,
  label,
  placeholder,
  onPick,
  kinds,
  texts,
  keepPickedName = false,
  hasShortcut = false,
}: SearchBoxProps) {
  const listId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const results = useMemo(
    () => searchEntities(index, query, { kinds, texts }),
    [index, query, kinds, texts],
  );
  const input = useRef<HTMLInputElement>(null);
  useSearchShortcut(input, hasShortcut);
  const showList = open && results.length > 0;
  const hasNoMatches = open && query.trim() !== '' && results.length === 0;

  const pick = (result: SearchResult) => {
    onPick(result);
    setQuery(keepPickedName ? result.name : '');
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current) => (current + step + results.length) % Math.max(results.length, 1));
    } else if (event.key === 'Enter' && showList) {
      event.preventDefault();
      const result = results[active];
      if (result) pick(result);
    } else if (event.key === 'Escape' && showList) {
      // Close the list without letting the drawer's Escape handler close the drawer too.
      event.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div className="search">
      <input
        ref={input}
        type="search"
        aria-keyshortcuts={hasShortcut ? 'Control+K Meta+K' : undefined}
        role="combobox"
        aria-label={label}
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList ? `${listId}-${active}` : undefined}
        placeholder={placeholder}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        autoComplete="off"
        spellCheck={false}
      />
      {hasShortcut && query === '' && (
        <kbd className="search-shortcut" aria-hidden="true">
          {isMac() ? '⌘K' : 'Ctrl K'}
        </kbd>
      )}
      <p className="visually-hidden" role="status">
        {open && query.trim() !== '' && countText(results.length)}
      </p>
      {hasNoMatches && (
        // The status above already reads this out.
        <p className="search-results search-empty" aria-hidden="true">
          No matches{texts && '. Try a single name, work or idea.'}
        </p>
      )}
      {showList && (
        <ul id={listId} role="listbox" className="search-results">
          {results.map((result, position) => (
            <li
              key={`${result.kind}:${result.id}`}
              id={`${listId}-${position}`}
              role="option"
              aria-selected={position === active}
              // mousedown, not click: it fires before the input's blur closes the list.
              onMouseDown={(event) => {
                event.preventDefault();
                pick(result);
              }}
              onMouseEnter={() => setActive(position)}
            >
              <span>{result.name}</span>
              {result.matchedAlias && <span className="search-alias">{result.matchedAlias}</span>}
              {result.found && (
                <>
                  <span className="search-found">{result.found.title}</span>
                  <span className="search-kind">{FOUND_LABELS[result.found.in]}</span>
                </>
              )}
              {result.kind === 'school' && <span className="search-kind">School</span>}
              {result.kind === 'concept' && <span className="search-kind">Concept</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function countText(count: number): string {
  if (count === 0) return 'No matches';
  return count === 1 ? '1 match' : `${count} matches`;
}
