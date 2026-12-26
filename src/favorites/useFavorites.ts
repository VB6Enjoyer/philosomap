import { useSyncExternalStore } from 'react';
import { favorites } from './favorites.ts';
import type { Favorites } from './store.ts';

/** The entries the reader has starred, up to date with every star on the page. */
export function useFavorites(): Favorites {
  return useSyncExternalStore(favorites.subscribe, favorites.current);
}
