/**
 * Picks a thinker at random for the Random button: any of `candidates` but the
 * one already open, so each press shows someone new. `random` returns a number
 * in [0, 1), as Math.random does; tests pass their own.
 *
 * @returns The chosen ID; the open thinker only when no one else is left; null
 *   when there are no candidates.
 */
export function randomThinker(
  candidates: Iterable<string>,
  currentId: string | null,
  random: () => number = Math.random,
): string | null {
  const all = [...candidates];
  const others = all.filter((id) => id !== currentId);
  const pool = others.length > 0 ? others : all;
  if (pool.length === 0) return null;
  return pool[Math.min(Math.floor(random() * pool.length), pool.length - 1)] as string;
}
