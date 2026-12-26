/**
 * Favorites on the text pages: the star button of an entry, and the list atop
 * the All thinkers page, which takes the names from the links already there.
 */
import { entryId, listEntries } from '../pageEntries.ts';
import { favorites } from './favorites.ts';

export function enableFavorites(): void {
  const update = () => {
    updateButtons();
    listEntries('[data-favorites]', favorites.current().ids);
  };
  document.addEventListener('click', ({ target }) => {
    if (!(target instanceof Element) || !target.closest('[data-favorite]')) return;
    const id = entryId(target.closest<HTMLElement>('[data-entry]')?.dataset.entry);
    if (id) favorites.toggle(id);
  });
  favorites.subscribe(update);
  update();
}

function updateButtons(): void {
  const { ids } = favorites.current();
  for (const button of document.querySelectorAll<HTMLElement>('[data-favorite]')) {
    const id = entryId(button.closest<HTMLElement>('[data-entry]')?.dataset.entry);
    button.setAttribute('aria-pressed', String(id !== undefined && ids.includes(id)));
  }
}
