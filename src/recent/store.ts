/**
 * The entries a reader opened last, kept in localStorage on their own device.
 * The map and the text pages share it.
 */
import { createStoredState, entryIds, type StoredState } from '../storedState.ts';

const STORAGE_KEY = 'philosomap-recent';
/** Enough to find one's way back, and few enough to read through. */
export const RECENT_LIMIT = 30;

interface Recent {
  /** The last one opened first. */
  ids: readonly string[];
}

const NONE: Recent = { ids: [] };

export interface RecentStore extends Omit<StoredState<Recent>, 'change'> {
  /** Puts an entry first, as the one just opened. */
  add: (id: string) => void;
  clear: () => void;
}

/** @param storage Called rather than read, since browsers that block storage throw on access. */
export function createRecentStore(
  storage: () => Pick<Storage, 'getItem' | 'setItem'>,
): RecentStore {
  const { change, ...state } = createStoredState({
    key: STORAGE_KEY,
    initial: NONE,
    parse: ({ ids }: { ids?: unknown }) => ({ ids: entryIds(ids).slice(0, RECENT_LIMIT) }),
    storage,
  });
  return {
    ...state,
    add: (id) =>
      change(({ ids }) => ({
        ids: [id, ...ids.filter((other) => other !== id)].slice(0, RECENT_LIMIT),
      })),
    clear: () => change(() => NONE),
  };
}
