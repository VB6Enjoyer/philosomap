/**
 * The display options dialog, built with plain DOM calls because the text pages
 * open it too, and they load no framework.
 */
import { DISPLAY_OPTIONS, type Choices, type OptionName } from './options.ts';
import type { DisplayStore } from './store.ts';

const DIALOG_CLASS = 'display-dialog';
const HEADING_ID = 'display-dialog-heading';

interface OptionText<Name extends OptionName> {
  title: string;
  hint?: string;
  values: Record<Choices[Name], string>;
}

const TEXTS: { [Name in OptionName]: OptionText<Name> } = {
  theme: { title: 'Theme', values: { dark: 'Dark', light: 'Light', auto: 'Match device' } },
  contrast: {
    title: 'Contrast',
    values: { auto: 'Match device', standard: 'Standard', high: 'High' },
  },
  text: {
    title: 'Text size',
    values: { standard: 'Standard', large: 'Large', largest: 'Largest' },
  },
  font: {
    title: 'Font',
    hint: 'OpenDyslexic has heavier bottoms, so letters are harder to flip. It also turns off italics and capitals.',
    values: { standard: 'Standard', sans: 'Sans-serif', dyslexic: 'OpenDyslexic' },
  },
  colors: {
    title: 'Colour vision',
    hint: 'Changes the map’s colours for relations and eras.',
    values: {
      standard: 'Standard',
      'red-green': 'Red-green',
      'blue-yellow': 'Blue-yellow',
      grayscale: 'Greyscale',
    },
  },
  images: {
    title: 'Images',
    hint: 'Off shows initials and downloads no portraits, which also saves data.',
    values: { on: 'On', off: 'Off' },
  },
  motion: {
    title: 'Motion',
    hint: 'Reduced jumps to a thinker instead of gliding there.',
    values: { auto: 'Match device', full: 'Full', reduced: 'Reduced' },
  },
};

/** Opens the dialog, over whichever page it is on. `onChange` runs after every choice. */
export function openDisplayDialog(store: DisplayStore, onChange: () => void): void {
  if (document.querySelector(`.${DIALOG_CLASS}`)) return;
  const status = element('p', { className: 'display-status', role: 'status' });
  const form = element('form', { method: 'dialog' });
  const showChoices = () => {
    for (const [name, value] of Object.entries(store.choices())) {
      (form.elements.namedItem(name) as RadioNodeList).value = value;
    }
  };
  const resetButton = button('Reset', () => {
    store.reset();
    onChange();
    showChoices();
    status.textContent = 'Back to the default display.';
  });
  const linkButton = button('Copy link', () => {
    void copyLink(store.link()).then((message) => (status.textContent = message));
  });
  linkButton.title = 'A link to this page with these options turned on';

  form.append(
    ...(Object.keys(DISPLAY_OPTIONS) as OptionName[]).map((name) => optionFields(name)),
    status,
    element('div', { className: 'display-actions' }, [
      resetButton,
      linkButton,
      element('button', { type: 'submit', className: 'display-done', textContent: 'Done' }),
    ]),
  );
  form.addEventListener('change', ({ target }) => {
    const { name, value } = target as HTMLInputElement;
    store.choose(name as OptionName, value as Choices[OptionName]);
    status.textContent = '';
    onChange();
  });
  showChoices();

  const dialog = element('dialog', { className: DIALOG_CLASS }, [
    element('h2', { id: HEADING_ID, textContent: 'Accessibility and display' }),
    element('p', {
      className: 'display-intro',
      textContent: 'Changes apply at once and are remembered on this device.',
    }),
    form,
  ]);
  dialog.setAttribute('aria-labelledby', HEADING_ID);
  // Escape closes the dialog alone, not the map's details as well.
  dialog.addEventListener('keydown', (event) => event.stopPropagation());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  // Not the first of the options, where the browser starts, but the first one chosen.
  form.querySelector<HTMLInputElement>('input:checked')?.focus();
}

/** One option as a group of radio buttons, which screen readers announce with their place in it. */
function optionFields(name: OptionName): HTMLElement {
  const { title, hint, values } = TEXTS[name] as OptionText<OptionName>;
  const hintId = `display-${name}-hint`;
  const fieldset = element('fieldset', {}, [
    element('legend', { textContent: title }),
    element(
      'div',
      { className: 'display-values' },
      Object.entries(values).map(([value, label]) =>
        element('label', {}, [
          element('input', { type: 'radio', name, value }),
          element('span', { textContent: label }),
        ]),
      ),
    ),
  ]);
  if (hint) {
    fieldset.setAttribute('aria-describedby', hintId);
    fieldset.append(element('p', { id: hintId, textContent: hint }));
  }
  return fieldset;
}

/** @returns what to tell the reader. */
async function copyLink(link: string): Promise<string> {
  try {
    await navigator.clipboard.writeText(link);
    return 'Link copied. It opens this page with these options.';
  } catch {
    // No permission, or no secure connection: the link can still be copied by hand.
    return `Copy this link: ${link}`;
  }
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const made = element('button', { type: 'button', textContent: label });
  made.addEventListener('click', onClick);
  return made;
}

function element<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  properties: Partial<HTMLElementTagNameMap[Tag]>,
  children: Node[] = [],
): HTMLElementTagNameMap[Tag] {
  const made = Object.assign(document.createElement(tag), properties);
  made.append(...children);
  return made;
}
