/** Recently viewed entries on the text pages: remembers the entry read, and lists them on the All thinkers page. */
import { entryId, listEntries } from '../pageEntries.ts';
import { recent } from './recent.ts';

export function enableRecent(): void {
  const id = entryId(document.querySelector<HTMLElement>('[data-entry]')?.dataset.entry);
  if (id) recent.add(id);
  const update = () => listEntries('[data-recent]', recent.current().ids);
  document.addEventListener('click', ({ target }) => {
    if (target instanceof Element && target.closest('[data-clear-recent]')) recent.clear();
  });
  recent.subscribe(update);
  update();
}
