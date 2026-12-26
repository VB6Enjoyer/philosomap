import type { ReactNode } from 'react';
import type { Selection } from './route.ts';
import { ABOUT_PAGE_PATH, INDEX_PAGE_PATH, textPagePath } from './textPages.ts';

interface MapUnavailableProps {
  /** What the reader's link points to. */
  selection: Selection | null;
  /** Why there is no map. */
  children: ReactNode;
  /** Set when loading the page anew may help. */
  canRetry?: boolean;
}

/** Shown instead of the map when it cannot be drawn; points to the text pages. */
export function MapUnavailable({ selection, children, canRetry = false }: MapUnavailableProps) {
  return (
    <main className="status map-unavailable">
      <h1>Philosomap</h1>
      <p role="alert">{children}</p>
      {canRetry && (
        <p>
          <button type="button" className="tool-button" onClick={() => window.location.reload()}>
            Try again
          </button>
        </p>
      )}
      <p>Everything on the map is also on plain text pages:</p>
      <ul>
        {selection && (
          <li>
            <a href={textPagePath(selection)}>The page this link points to</a>
          </li>
        )}
        <li>
          <a href={INDEX_PAGE_PATH}>All thinkers</a>
        </li>
        <li>
          <a href={ABOUT_PAGE_PATH}>About Philosomap</a>
        </li>
      </ul>
    </main>
  );
}
