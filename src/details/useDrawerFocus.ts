import { useEffect, useRef, useState, type RefObject } from 'react';

/** Focus here, or nowhere, moves into the drawer when it opens: the reader is done with it. */
const LEFT_BEHIND = '.search, .drawer';
const MAP = '.map-canvas';

/**
 * Takes keyboard and screen reader users to the drawer's heading when they pick
 * something in the search or in the drawer itself, and to the map when it closes.
 * Focus on anything else, such as a tour's Next button, stays where it is.
 *
 * @param selected What the drawer shows, or null while it is closed.
 * @returns what to announce when the drawer changed but focus stayed.
 */
export function useDrawerFocus(
  drawerRef: RefObject<HTMLElement | null>,
  selected: string | null,
): string {
  const [announcement, setAnnouncement] = useState('');
  // What the page opened with is not announced: the reader has yet to do anything.
  const shownRef = useRef(selected);

  useEffect(() => {
    if (shownRef.current === selected) return;
    shownRef.current = selected;
    const focused = document.activeElement;
    const isFree =
      !focused || focused === document.body || focused.matches(`:is(${LEFT_BEHIND}) *`);
    const heading = drawerRef.current?.querySelector('h2');
    const target = heading ?? document.querySelector<HTMLElement>(MAP);
    if (heading) heading.tabIndex = -1;
    if (isFree) target?.focus({ preventScroll: true });
    setAnnouncement(heading && !isFree ? `Details of ${heading.textContent} opened` : '');
  }, [drawerRef, selected]);

  return announcement;
}
