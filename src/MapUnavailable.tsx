import type { Selection } from './route.ts';
import { ABOUT_PAGE_PATH, INDEX_PAGE_PATH, textPagePath } from './textPages.ts';

/** Shown instead of the map when the browser gives it no WebGL 2; points to the text pages. */
export function MapUnavailable({ selection }: { selection: Selection | null }) {
  return (
    <main className="status map-unavailable">
      <h1>Philosomap</h1>
      <p role="alert">
        The map needs WebGL 2, which this browser is not providing. It may be switched off in the
        browser’s settings, blocked by a privacy setting or extension, or unavailable while hardware
        acceleration is off.
      </p>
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
