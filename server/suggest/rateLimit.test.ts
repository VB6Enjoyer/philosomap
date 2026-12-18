import { describe, expect, it } from 'vitest';
import { createRateLimiter } from './rateLimit.ts';

describe('createRateLimiter', () => {
  it('allows a visitor up to the limit within the window', () => {
    const allow = createRateLimiter({ limit: 2, windowMs: 1000, now: () => 0 });

    expect([allow('a'), allow('a'), allow('a')]).toEqual([true, true, false]);
  });

  it('counts each visitor separately', () => {
    const allow = createRateLimiter({ limit: 1, windowMs: 1000, now: () => 0 });

    expect([allow('a'), allow('b')]).toEqual([true, true]);
  });

  it('allows the visitor again once the window has passed', () => {
    let time = 0;
    const allow = createRateLimiter({ limit: 1, windowMs: 1000, now: () => time });
    allow('a');

    time = 1001;

    expect(allow('a')).toBe(true);
  });
});
