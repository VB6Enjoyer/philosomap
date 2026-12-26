/**
 * The display in effect, kept as `data-` attributes on the page's root element,
 * where the stylesheets read it. boot.ts sets it before anything is drawn.
 */
import { DEFAULT_CHOICES, OPTION_NAMES, resolveDisplay, type Display } from './options.ts';

/** Fired on the document after the display changes. */
export const DISPLAY_CHANGE_EVENT = 'displaychange';

const PLAIN_DEVICE = { light: false, moreContrast: false, reducedMotion: false };
/** The display where boot.ts has not run, as in tests. */
export const DEFAULT_DISPLAY: Display = resolveDisplay(DEFAULT_CHOICES, PLAIN_DEVICE);

export function applyDisplay(display: Display, root: HTMLElement = document.documentElement): void {
  for (const name of OPTION_NAMES) root.dataset[name] = display[name];
}

export function currentDisplay(root: HTMLElement = document.documentElement): Display {
  const attributes = Object.fromEntries(
    OPTION_NAMES.flatMap((name) => (root.dataset[name] ? [[name, root.dataset[name]]] : [])),
  );
  return { ...DEFAULT_DISPLAY, ...attributes };
}

/** A duration that ends at the next frame; 0 would divide by zero in sigma's animations. */
const INSTANT_MS = 1;

/** How long an animation of `duration` milliseconds should take, for a reader who may want none. */
export function animationMs(duration: number): number {
  return currentDisplay().motion === 'reduced' ? INSTANT_MS : duration;
}
