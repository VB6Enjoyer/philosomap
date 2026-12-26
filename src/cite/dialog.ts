/** The dialog that shows how to cite an entry. Plain DOM, since the text pages open it too. */
import { button, element, openDialog } from '../dom.ts';
import type { NamedEntry } from '../namedEntry.ts';
import { textPagePath } from '../textPages.ts';
import { citationText, citationsOf, type Citation } from './citations.ts';

export function openCitationDialog(entry: NamedEntry): void {
  const url = siteOrigin() + textPagePath(entry);
  const status = element('p', { className: 'display-status', role: 'status' });
  const dialog = openDialog('cite-dialog', `Cite this entry: ${entry.name}`, [
    element('p', {
      textContent:
        'For a single claim, please consult and cite the source given beside it. Entries are revised often, so keep the date.',
    }),
    ...citationsOf({ id: entry.id, name: entry.name, url }, new Date()).map((citation) =>
      citationBlock(citation, (message) => status.replaceChildren(message)),
    ),
    status,
    element('div', { className: 'display-actions' }, [
      Object.assign(
        button('Done', () => dialog.close()),
        { className: 'display-done' },
      ),
    ]),
  ]);
}

function citationBlock(citation: Citation, say: (message: string) => void): HTMLElement {
  const copy = button('Copy', () => {
    void navigator.clipboard.writeText(citationText(citation)).then(
      () => say(`${citation.style} citation copied.`),
      // No permission, or no secure connection: it can still be selected.
      () => say('Your browser did not allow copying. Please select the text instead.'),
    );
  });
  copy.className = 'link-button';
  copy.setAttribute('aria-label', `Copy the ${citation.style} citation`);
  return element('section', { className: 'citation' }, [
    element('div', { className: 'citation-heading' }, [
      element('h3', { textContent: citation.style }),
      copy,
    ]),
    element(
      citation.isCode ? 'pre' : 'p',
      { className: 'citation-text' },
      citation.parts.map(({ text, italic }) =>
        italic ? element('i', { textContent: text }) : new Text(text),
      ),
    ),
  ]);
}

/** Where the site lives, which on a copy of it is not the address in the bar. */
function siteOrigin(): string {
  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  return canonical ? new URL(canonical.href).origin : window.location.origin;
}
