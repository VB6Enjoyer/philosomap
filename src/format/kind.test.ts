import { describe, expect, it } from 'vitest';
import { kindLabel } from './kind.ts';

describe('kindLabel', () => {
  it('capitalizes a one-word kind', () => {
    expect(kindLabel('philosopher')).toBe('Philosopher');
  });

  it('spells a hyphenated kind as words', () => {
    expect(kindLabel('religious-leader')).toBe('Religious leader');
  });
});
