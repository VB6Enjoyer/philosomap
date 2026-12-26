import { createFavoriteStore } from './store.ts';

/** The reader's favorites, up to date with the site's other tabs. */
export const favorites = createFavoriteStore(() => window.localStorage);

window.addEventListener('storage', favorites.reload);
