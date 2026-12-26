import { createRecentStore } from './store.ts';

/** The entries the reader opened last, up to date with the site's other tabs. */
export const recent = createRecentStore(() => window.localStorage);

window.addEventListener('storage', recent.reload);
