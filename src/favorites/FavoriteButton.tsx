import { favorites } from './favorites.ts';
import { useFavorites } from './useFavorites.ts';

/** Stars an entry, or takes its star away. */
export function FavoriteButton({ id }: { id: string }) {
  const isFavorite = useFavorites().ids.includes(id);
  return (
    <button
      type="button"
      className="favorite-button"
      aria-pressed={isFavorite}
      onClick={() => favorites.toggle(id)}
    >
      Favorite
    </button>
  );
}
