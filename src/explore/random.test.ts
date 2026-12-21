import { describe, expect, it } from 'vitest';
import { randomThinker } from './random.ts';

describe('randomThinker', () => {
  const thinkers = ['plato', 'aristotle', 'zeno'];

  it('picks the thinker at the share of the list the random number gives', () => {
    expect(randomThinker(thinkers, null, () => 0)).toBe('plato');
    expect(randomThinker(thinkers, null, () => 0.5)).toBe('aristotle');
    expect(randomThinker(thinkers, null, () => 0.99)).toBe('zeno');
  });

  it('never picks the thinker already open while there is anyone else', () => {
    const picks = [0, 0.3, 0.6, 0.99].map((share) =>
      randomThinker(thinkers, 'aristotle', () => share),
    );

    expect(picks).not.toContain('aristotle');
  });

  it('picks the open thinker when they are the only one left', () => {
    expect(randomThinker(['plato'], 'plato', () => 0.5)).toBe('plato');
  });

  it('picks no one when there are no thinkers', () => {
    expect(randomThinker([], null)).toBeNull();
  });
});
