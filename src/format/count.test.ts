import { describe, expect, it } from 'vitest';
import { formatCount } from './count.ts';

describe('formatCount', () => {
  it('separates thousands', () => {
    expect(formatCount(23924)).toBe('23,924');
  });
});
