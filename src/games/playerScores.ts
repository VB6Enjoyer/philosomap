import { createScoreStore } from './scores.ts';

/** The player's scores, up to date with the site's other tabs. */
export const playerScores = createScoreStore(() => window.localStorage);

window.addEventListener('storage', playerScores.reload);
