/** Offers the favorites a link carries, which are only added if the reader agrees. */
import type { GraphIndex } from '../data/graphIndex.ts';
import { button, element, openDialog } from '../dom.ts';
import { findEntry } from '../namedEntry.ts';
import { favorites } from './favorites.ts';

/**
 * @param ids The entries in the link; those not on the map are left out.
 * @param onAdded Called once the reader has added them.
 * @returns the dialog, or null when the link brings none that are on the map.
 */
export function offerFavorites(
  index: GraphIndex,
  ids: readonly string[],
  onAdded: () => void,
): HTMLDialogElement | null {
  const entries = ids.flatMap((id) => findEntry(index, id) ?? []);
  if (entries.length === 0) return null;
  const starred = favorites.current().ids;
  const added = entries.filter(({ id }) => !starred.includes(id));
  const already = entries.length - added.length;

  const done = button(added.length > 0 ? 'Not now' : 'Done', () => dialog.close());
  const add = button('Add to my favorites', () => {
    favorites.add(added.map(({ id }) => id));
    dialog.close();
    onAdded();
  });
  const main = added.length > 0 ? add : done;
  main.className = 'display-done';
  const dialog = openDialog('favorites-offer', offerHeading(added.length), [
    ...(added.length > 0
      ? [
          element('p', {
            textContent: `This link carries someone’s favorites, or your own from another device.${
              already > 0 ? ` You already have ${already} more of them.` : ''
            }`,
          }),
          element(
            'ul',
            { className: 'offered-favorites' },
            added.map(({ name }) => element('li', { textContent: name })),
          ),
        ]
      : [element('p', { textContent: 'There is nothing to add.' })]),
    element('div', { className: 'display-actions' }, added.length > 0 ? [done, add] : [done]),
  ]);
  main.focus();
  return dialog;
}

function offerHeading(count: number): string {
  if (count === 0) return 'You already have the favorites in this link';
  return count === 1 ? 'Add this favorite?' : `Add these ${count} favorites?`;
}
