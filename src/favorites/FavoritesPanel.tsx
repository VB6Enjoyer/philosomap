import type { GraphIndex } from '../data/graphIndex.ts';
import { EntityLink } from '../details/EntityLink.tsx';
import { findEntry } from '../namedEntry.ts';
import { FavoritesTransfer } from './FavoritesTransfer.tsx';
import { favorites } from './favorites.ts';
import { useFavorites } from './useFavorites.ts';

interface FavoritesPanelProps {
  index: GraphIndex;
  /** Starred entries still in the data, in the order they were added. */
  ids: readonly string[];
  onlyFavorites: boolean;
  onOnlyFavoritesChange: (onlyFavorites: boolean) => void;
}

/** The reader's starred entries, to open them again and choose how the map treats them. */
export function FavoritesPanel({
  index,
  ids,
  onlyFavorites,
  onOnlyFavoritesChange,
}: FavoritesPanelProps) {
  const { alwaysShown } = useFavorites();
  return (
    <section className="panel favorites-panel" aria-label="Favorites">
      {ids.length === 0 && (
        <p className="panel-hint">
          None yet. Open a thinker, school or concept and press <b>Favorite</b> under its name to
          keep it here.
        </p>
      )}
      {ids.length > 0 && (
        <>
          <label className="favorites-option">
            <input
              type="checkbox"
              checked={alwaysShown}
              onChange={(event) => favorites.setAlwaysShown(event.target.checked)}
            />
            Always on the map, however far out it is zoomed
          </label>
          <label className="favorites-option">
            <input
              type="checkbox"
              checked={onlyFavorites}
              onChange={(event) => onOnlyFavoritesChange(event.target.checked)}
            />
            Show only favorite thinkers
          </label>
          <ul className="entry-list">
            {ids.map((id) => (
              <li key={id}>
                <EntityLink index={index} id={id} />
                <button
                  type="button"
                  className="text-button"
                  aria-label={`Remove ${findEntry(index, id)?.name ?? id} from favorites`}
                  onClick={() => favorites.toggle(id)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {/* In one place whether or not there are favorites, so that adding the first from a file keeps its message. */}
      <FavoritesTransfer index={index} ids={ids} />
      <p className="panel-hint">Saved in this browser only.</p>
    </section>
  );
}
