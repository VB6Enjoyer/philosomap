/**
 * When the map tools show. They sit over the map, so on narrower screens they
 * start hidden behind the Menu button, and on phones they open as a sheet over
 * the top of the map that closes once a tool is picked.
 */

/** Widest screen, in CSS pixels, on which the menu opens as a sheet; styles.css uses the same breakpoint. */
export const PHONE_MAX_WIDTH_PX = 640;
/** Narrowest screen, in CSS pixels, on which the tools start shown. */
export const MENU_OPEN_MIN_WIDTH_PX = 1024;

/** Whether the tools are shown when the page opens on a screen `width` pixels wide. */
export function menuStartsOpen(width: number): boolean {
  return width >= MENU_OPEN_MIN_WIDTH_PX;
}

/** Whether, on a screen `width` pixels wide, the menu is a sheet over the map that a choice closes. */
export function menuIsSheet(width: number): boolean {
  return width <= PHONE_MAX_WIDTH_PX;
}
