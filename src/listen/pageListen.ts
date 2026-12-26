/** Makes the Listen button of the text pages work; it reads the page's own summary and key ideas. */
import { entryAround } from '../namedEntry.ts';
import { reader } from './listen.ts';
import { listenLabel } from './reader.ts';
import { spokenPieces, type SpokenEntry } from './spokenText.ts';

export function enableListening(): void {
  const button = document.querySelector<HTMLButtonElement>('[data-listen]');
  const entry = button && entryAround(button);
  if (!button || !entry || !reader) return;
  const { current, subscribe, toggle } = reader;
  button.hidden = false;
  button.addEventListener('click', () => toggle(entry.id, spokenPieces(entryOnPage(entry.name))));
  subscribe(() => {
    button.textContent = listenLabel(current(), entry.id);
  });
}

function entryOnPage(name: string): SpokenEntry {
  const textOf = (element: Element | null) => element?.textContent ?? '';
  return {
    name,
    summary: textOf(document.querySelector('.summary')),
    keyIdeas: [...document.querySelectorAll('.ideas dt')].map((title) => ({
      title: textOf(title),
      text: textOf(title.nextElementSibling),
    })),
  };
}
