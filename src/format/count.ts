/** A number as readers expect it, with separators: `7,909`. */
export function formatCount(count: number): string {
  return count.toLocaleString('en');
}
