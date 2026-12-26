/**
 * Favorites on the text pages: the star button of an entry, and the list atop
 * the All thinkers page, which takes the names from the links already there.
 */
import { favorites } from './favorites.ts';

export function enableFavorites(): void {
  const update = () => {
    updateButtons();
    updateLists();
  };
  document.addEventListener('click', ({ target }) => {
    if (!(target instanceof Element) || !target.closest('[data-favorite]')) return;
    const id = entryId(target.closest<HTMLElement>('[data-entry]')?.dataset.entry);
    if (id) favorites.toggle(id);
  });
  favorites.subscribe(update);
  update();
}

/** The ID in `thinker/plato` or `/thinkers/plato/`. */
export function entryId(address: string | undefined): string | undefined {
  return address?.split('/').filter(Boolean)[1];
}

function updateButtons(): void {
  const { ids } = favorites.current();
  for (const button of document.querySelectorAll<HTMLElement>('[data-favorite]')) {
    const id = entryId(button.closest<HTMLElement>('[data-entry]')?.dataset.entry);
    button.setAttribute('aria-pressed', String(id !== undefined && ids.includes(id)));
  }
}

function updateLists(): void {
  const section = document.querySelector<HTMLElement>('[data-favorites]');
  if (!section) return;
  const links = new Map(
    [...document.querySelectorAll<HTMLAnchorElement>('.index-section li > a')].map((link) => [
      entryId(link.pathname),
      link,
    ]),
  );
  const items = favorites.current().ids.flatMap((id) => {
    const link = links.get(id);
    if (!link) return [];
    const item = document.createElement('li');
    item.append(link.cloneNode(true));
    return [item];
  });
  section.querySelector('ul')?.replaceChildren(...items);
  section.hidden = items.length === 0;
}
