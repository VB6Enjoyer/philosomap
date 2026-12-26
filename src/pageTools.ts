/**
 * What the text pages do beyond being read: the script behind their buttons,
 * built as `/page-tools.js` (scripts/browserScripts.ts). The pages keep those
 * buttons hidden until it runs, since they do nothing without it.
 */
import { enableReportButtons } from './report/buttons.ts';

enableReportButtons();
for (const hidden of document.querySelectorAll<HTMLElement>('[data-needs-script]')) {
  hidden.hidden = false;
}
