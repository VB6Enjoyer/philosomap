/**
 * The entries a reader has starred, kept in localStorage on their own device.
 * The map and the text pages share it.
 */
import { ID_PATTERN } from '../data/vocabulary.ts';

const STORAGE_KEY = 'philosomap-favorites';

export interface Favorites {
  /** Thinkers, schools and concepts, whose IDs never clash, in the order they were added. */
  ids: readonly string[];
  /** Whether the map draws and names them however far out it is zoomed. */
  alwaysShown: boolean;
}

export const NO_FAVORITES: Favorites = { ids: [], alwaysShown: true };

export interface FavoriteStore {
  /** The same object until something changes. */
  current: () => Favorites;
  /** Adds the entry, or removes it if it is there. */
  toggle: (id: string) => void;
  setAlwaysShown: (alwaysShown: boolean) => void;
  /** Takes in what another tab saved. */
  reload: () => void;
  /** @returns a function that stops the calls. */
  subscribe: (onChange: () => void) => () => void;
}

/** @param storage Called rather than read, since browsers that block storage throw on access. */
export function createFavoriteStore(
  storage: () => Pick<Storage, 'getItem' | 'setItem'>,
): FavoriteStore {
  const listeners = new Set<() => void>();
  let favorites = read(storage) ?? NO_FAVORITES;

  const reload = () => {
    const saved = read(storage);
    // Kept as they are where nothing can be stored, so they last as long as the page.
    if (!saved || JSON.stringify(saved) === JSON.stringify(favorites)) return;
    favorites = saved;
    for (const listener of listeners) listener();
  };
  const change = (update: (from: Favorites) => Favorites) => {
    // Another tab may have saved since this page last looked.
    favorites = update(read(storage) ?? favorites);
    try {
      storage().setItem(STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // Blocked or full, as above.
    }
    for (const listener of listeners) listener();
  };

  return {
    current: () => favorites,
    toggle: (id) =>
      change((from) => ({
        ...from,
        ids: from.ids.includes(id) ? from.ids.filter((known) => known !== id) : [...from.ids, id],
      })),
    setAlwaysShown: (alwaysShown) => change((from) => ({ ...from, alwaysShown })),
    reload,
    subscribe: (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
  };
}

/** What is saved, without anything malformed; null when nothing is, or it cannot be read. */
function read(storage: () => Pick<Storage, 'getItem'>): Favorites | null {
  let saved: unknown;
  try {
    saved = JSON.parse(storage().getItem(STORAGE_KEY) ?? 'null');
  } catch {
    return null;
  }
  if (typeof saved !== 'object' || saved === null) return null;
  const { ids, alwaysShown } = saved as Record<string, unknown>;
  return {
    ids: Array.isArray(ids) ? [...new Set(ids.filter(isId))] : [],
    alwaysShown: alwaysShown !== false,
  };
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && ID_PATTERN.test(value);
}
