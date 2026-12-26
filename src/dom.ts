/** Plain DOM building, for what the text pages show too: they load no framework. */

/** A button that does `onClick`, and never submits the form it is in. */
export function button(label: string, onClick: () => void): HTMLButtonElement {
  const made = element('button', { type: 'button', textContent: label });
  made.addEventListener('click', onClick);
  return made;
}

/** An element with these properties and children. */
export function element<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  properties: Partial<HTMLElementTagNameMap[Tag]>,
  children: Node[] = [],
): HTMLElementTagNameMap[Tag] {
  const made = Object.assign(document.createElement(tag), properties);
  made.append(...children);
  return made;
}

const DIALOG_CLASS = 'display-dialog';

/**
 * Opens a dialog over the page, which goes away once closed.
 *
 * @param className Tells it apart from the site's other dialogs.
 */
export function openDialog(
  className: string,
  heading: string,
  children: Node[],
): HTMLDialogElement {
  const headingId = `${className}-heading`;
  const dialog = element('dialog', { className: `${DIALOG_CLASS} ${className}` }, [
    element('h2', { id: headingId, textContent: heading }),
    ...children,
  ]);
  dialog.setAttribute('aria-labelledby', headingId);
  // Escape closes the dialog alone, not the map's details as well.
  dialog.addEventListener('keydown', (event) => event.stopPropagation());
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
