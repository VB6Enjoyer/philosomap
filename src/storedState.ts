/** Something the site remembers for a reader, kept in localStorage on their own device. */
import { ID_PATTERN } from './data/vocabulary.ts';

export interface StoredState<T> {
  /** The same object until something changes. */
  current: () => T;
  change: (update: (from: T) => T) => void;
  /** Takes in what another tab saved. */
  reload: () => void;
  /** @returns a function that stops the calls. */
  subscribe: (onChange: () => void) => () => void;
}

export interface StoredStateOptions<T> {
  /** Its name in localStorage. */
  key: string;
  /** What it is until something is saved. */
  initial: T;
  /** Reads what was saved, leaving out anything malformed. */
  parse: (saved: object) => T;
  /** Called rather than read, since browsers that block storage throw on access. */
  storage: () => Pick<Storage, 'getItem' | 'setItem'>;
}

export function createStoredState<T>({
  key,
  initial,
  parse,
  storage,
}: StoredStateOptions<T>): StoredState<T> {
  const listeners = new Set<() => void>();
  /** Null when nothing is saved, or it cannot be read. */
  const read = (): T | null => {
    try {
      const saved: unknown = JSON.parse(storage().getItem(key) ?? 'null');
      return typeof saved === 'object' && saved !== null ? parse(saved) : null;
    } catch {
      return null;
    }
  };
  let state = read() ?? initial;

  return {
    current: () => state,
    change: (update) => {
      // Another tab may have saved since this page last looked.
      state = update(read() ?? state);
      try {
        storage().setItem(key, JSON.stringify(state));
      } catch {
        // Blocked or full: it then lasts as long as the page.
      }
      for (const listener of listeners) listener();
    },
    reload: () => {
      const saved = read();
      // Kept as it is where nothing can be stored, so it lasts as long as the page.
      if (!saved || JSON.stringify(saved) === JSON.stringify(state)) return;
      state = saved;
      for (const listener of listeners) listener();
    },
    subscribe: (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
  };
}

/** Each of `values` that is an entry's ID, once; none when it is no list. */
export function entryIds(values: unknown): string[] {
  return Array.isArray(values) ? [...new Set(values.filter(isId))] : [];
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && ID_PATTERN.test(value);
}
