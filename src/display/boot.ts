/**
 * Applies the reader's display choices and opens their dialog. Every page, map
 * and text alike, loads this first and waits for it, as `/display-options.js`
 * (built by scripts/browserScripts.ts), so nothing is drawn in the wrong theme
 * and no image is fetched for a reader who wants none.
 *
 * Any button with a `data-display-options` attribute opens the dialog.
 */
import { DISPLAY_CHANGE_EVENT, applyDisplay } from './current.ts';
import { openDisplayDialog } from './dialog.ts';
import { resolveDisplay } from './options.ts';
import { createDisplayStore } from './store.ts';

const OPEN_BUTTON = '[data-display-options]';

const store = createDisplayStore({
  saved: () => window.localStorage,
  visit: () => window.sessionStorage,
  address: () => window.location.href,
  replaceAddress: (address) => window.history.replaceState(window.history.state, '', address),
});

const device = {
  light: window.matchMedia('(prefers-color-scheme: light)'),
  moreContrast: window.matchMedia('(prefers-contrast: more)'),
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)'),
};

function update(): void {
  applyDisplay(
    resolveDisplay(store.choices(), {
      light: device.light.matches,
      moreContrast: device.moreContrast.matches,
      reducedMotion: device.reducedMotion.matches,
    }),
  );
  document.dispatchEvent(new Event(DISPLAY_CHANGE_EVENT));
}

update();
for (const query of Object.values(device)) query.addEventListener('change', update);

document.addEventListener('click', ({ target }) => {
  if (target instanceof Element && target.closest(OPEN_BUTTON)) openDisplayDialog(store, update);
});

// The text pages hide the button until here, since it needs this script.
document.addEventListener('DOMContentLoaded', () => {
  for (const button of document.querySelectorAll<HTMLElement>(OPEN_BUTTON)) button.hidden = false;
});
