/** Longest to wait for a paint: a tab in the background gets none until it is looked at. */
const MAX_WAIT_MS = 100;

/** Resolves once the browser has had the chance to show what was last rendered, before work that blocks it. */
export function afterPaint(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, MAX_WAIT_MS);
    // The frame callback runs just before the paint; a timer set there, just after.
    requestAnimationFrame(() => setTimeout(resolve));
  });
}
