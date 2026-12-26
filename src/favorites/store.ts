/**
 * The entries a reader has starred, kept in localStorage on their own device.
 * The map and the text pages share it.
 */
import { createStoredState, entryIds, type StoredState } from '../storedState.ts';

const STORAGE_KEY = 'philosomap-favorites';

export interface Favorites {
  /** Thinkers, schools and concepts, whose IDs never clash, in the order they were added. */
  ids: readonly string[];
  /** Whether the map draws and names them however far out it is zoomed. */
  alwaysShown: boolean;
}

export const NO_FAVORITES: Favorites = { ids: [], alwaysShown: true };

export interface FavoriteStore extends Omit<StoredState<Favorites>, 'change'> {
  /** Adds the entry, or removes it if it is there. */
  toggle: (id: string) => void;
  /** Adds those that are not there yet. */
  add: (ids: readonly string[]) => void;
  setAlwaysShown: (alwaysShown: boolean) => void;
}

/** @param storage Called rather than read, since browsers that block storage throw on access. */
export function createFavoriteStore(
  storage: () => Pick<Storage, 'getItem' | 'setItem'>,
): FavoriteStore {
  const { change, ...state } = createStoredState({
    key: STORAGE_KEY,
    initial: NO_FAVORITES,
    parse: parseFavorites,
    storage,
  });
  return {
    ...state,
    toggle: (id) =>
      change((from) => ({
        ...from,
        ids: from.ids.includes(id) ? from.ids.filter((known) => known !== id) : [...from.ids, id],
      })),
    add: (ids) => change((from) => ({ ...from, ids: [...new Set([...from.ids, ...ids])] })),
    setAlwaysShown: (alwaysShown) => change((from) => ({ ...from, alwaysShown })),
  };
}

function parseFavorites(saved: object): Favorites {
  const { ids, alwaysShown }: { ids?: unknown; alwaysShown?: unknown } = saved;
  return { ids: entryIds(ids), alwaysShown: alwaysShown !== false };
}
