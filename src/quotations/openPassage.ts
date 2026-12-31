/**
 * Whether a passage is open over the page. The browser closes it on Escape, and
 * what is under it should not close on the same key press.
 */
export function isPassageOpen(): boolean {
  // Browsers without popovers show the passages in the text and reject the selector.
  return (
    CSS.supports('selector(:popover-open)') &&
    document.querySelector('.passage:popover-open') !== null
  );
}
