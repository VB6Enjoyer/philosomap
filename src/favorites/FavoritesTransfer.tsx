import { useId, useRef, useState, type ChangeEvent } from 'react';
import type { GraphIndex } from '../data/graphIndex.ts';
import { downloadFile } from '../download.ts';
import { findEntry } from '../namedEntry.ts';
import { favorites } from './favorites.ts';
import {
  FAVORITES_FILE_NAME,
  MAX_FAVORITES_FILE_BYTES,
  additionSummary,
  favoritesFile,
  favoritesLink,
  favoritesSentence,
  readFavoritesFile,
} from './transfer.ts';

interface FavoritesTransferProps {
  index: GraphIndex;
  /** Starred entries still in the data, in the order they were added. */
  ids: readonly string[];
}

/** Ways to tell others one's favorites, or to take them to another browser. */
export function FavoritesTransfer({ index, ids }: FavoritesTransferProps) {
  const [message, setMessage] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const headingId = useId();

  const copy = (text: string, copied: string) =>
    navigator.clipboard.writeText(text).then(
      () => setMessage(copied),
      // No permission, or no secure connection: it can still be selected.
      () => setMessage(`Your browser did not allow copying. Here it is, to select: ${text}`),
    );
  const open = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_FAVORITES_FILE_BYTES) {
        throw new Error('That file is too large to be a favorites file.');
      }
      setMessage(addFavorites(index, readFavoritesFile(await file.text())));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
    // So that choosing the same file again counts as a change.
    target.value = '';
  };

  return (
    <div className="favorites-transfer" role="group" aria-labelledby={headingId}>
      <h3 id={headingId}>Share, or take to another device</h3>
      <div className="chips">
        {ids.length > 0 && (
          <>
            <button
              type="button"
              className="chip"
              onClick={() => {
                const entries = ids.flatMap((id) => findEntry(index, id) ?? []);
                void copy(favoritesSentence(entries), 'Copied as text.');
              }}
            >
              Copy as text
            </button>
            <button
              type="button"
              className="chip"
              onClick={() =>
                void copy(
                  favoritesLink(ids, window.location.href),
                  'Link copied. Opened in another browser, it offers to add these favorites there.',
                )
              }
            >
              Copy link
            </button>
            <button
              type="button"
              className="chip"
              onClick={() => {
                const file = new Blob([favoritesFile(ids)], { type: 'application/json' });
                downloadFile(file, FAVORITES_FILE_NAME);
                setMessage(`Saved as ${FAVORITES_FILE_NAME}.`);
              }}
            >
              Save to a file
            </button>
          </>
        )}
        <button type="button" className="chip" onClick={() => fileInput.current?.click()}>
          Add from a file
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          aria-label="Favorites file"
          hidden
          onChange={(event) => void open(event)}
        />
      </div>
      <p className="panel-hint" role="status">
        {message}
      </p>
    </div>
  );
}

/** Adds the entries on the map to the favorites. @returns what came of it, for the reader. */
function addFavorites(index: GraphIndex, ids: readonly string[]): string {
  const known = ids.filter((id) => findEntry(index, id));
  const added = known.filter((id) => !favorites.current().ids.includes(id));
  favorites.add(added);
  return additionSummary({
    added: added.length,
    already: known.length - added.length,
    unknown: ids.length - known.length,
  });
}
