import { useEffect, useState } from 'react';

const TICK_MS = 200;

/** The seconds left of `seconds`, counted from when the component appears; null without a clock. */
export function useCountdown(seconds: number, hasClock: boolean): number | null {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (!hasClock) return;
    // From a deadline, since a page in the background gets few ticks.
    const deadline = performance.now() + seconds * 1000;
    const timer = window.setInterval(() => {
      const now = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
      setLeft(now);
      if (now === 0) window.clearInterval(timer);
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [seconds, hasClock]);
  return hasClock ? left : null;
}
