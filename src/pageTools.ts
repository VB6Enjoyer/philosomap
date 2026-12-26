/**
 * What the text pages do beyond being read: the script behind their buttons,
 * built as `/page-tools.js` (scripts/browserScripts.ts). The pages keep those
 * buttons hidden until it runs, since they do nothing without it.
 */
import { removeBrokenPortraits } from './brokenPortraits.ts';
import { enableCitationButtons } from './cite/buttons.ts';
import { enableFavorites } from './favorites/pageFavorites.ts';
import { enableReportButtons } from './report/buttons.ts';

removeBrokenPortraits();
enableCitationButtons();
enableFavorites();
enableReportButtons();
for (const hidden of document.querySelectorAll<HTMLElement>('[data-needs-script]')) {
  hidden.hidden = false;
}
