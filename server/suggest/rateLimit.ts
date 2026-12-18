/**
 * Caps how many suggestions one visitor can send in a window of time. It is
 * kept in memory, so each running copy of the function counts on its own: a
 * brake on one person sending many, not a guarantee. The cap on suggestions
 * waiting for review (handle.ts) is the backstop.
 */

/** Visitors remembered before old entries are swept, so the map cannot grow without end. */
const SWEEP_AT = 1000;

export function createRateLimiter({
  limit,
  windowMs,
  now = Date.now,
}: {
  limit: number;
  windowMs: number;
  now?: () => number;
}): (visitor: string) => boolean {
  const sent = new Map<string, number[]>();

  return (visitor) => {
    const since = now() - windowMs;
    if (sent.size >= SWEEP_AT) {
      for (const [key, times] of sent) {
        if (times.every((time) => time <= since)) sent.delete(key);
      }
    }
    const recent = (sent.get(visitor) ?? []).filter((time) => time > since);
    if (recent.length >= limit) {
      sent.set(visitor, recent);
      return false;
    }
    sent.set(visitor, [...recent, now()]);
    return true;
  };
}
