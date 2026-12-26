/** Lists of the reader's own on the All thinkers page, which has a link to every entry to copy. */

/** The ID in `thinker/plato` or `/thinkers/plato/`. */
export function entryId(address: string | undefined): string | undefined {
  return address?.split('/').filter(Boolean)[1];
}

/** Fills the list in the element matching `selector`, if the page has one, and hides it when empty. */
export function listEntries(selector: string, ids: readonly string[]): void {
  const section = document.querySelector<HTMLElement>(selector);
  if (!section) return;
  const links = new Map(
    [...document.querySelectorAll<HTMLAnchorElement>('.index-section li > a')].map((link) => [
      entryId(link.pathname),
      link,
    ]),
  );
  const items = ids.flatMap((id) => {
    const link = links.get(id);
    if (!link) return [];
    const item = document.createElement('li');
    item.append(link.cloneNode(true));
    return [item];
  });
  section.querySelector('ul')?.replaceChildren(...items);
  section.hidden = items.length === 0;
}
