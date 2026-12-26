/** Makes the "Cite" buttons of the text pages work; see src/namedEntry.ts for the entry. */
import { entryAround } from '../namedEntry.ts';
import { openCitationDialog } from './dialog.ts';

export function enableCitationButtons(): void {
  document.addEventListener('click', ({ target }) => {
    if (!(target instanceof Element) || !target.closest('[data-cite]')) return;
    const entry = entryAround(target);
    if (entry) openCitationDialog(entry);
  });
}
