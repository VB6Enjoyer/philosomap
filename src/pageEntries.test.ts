import { describe, expect, it } from 'vitest';
import { entryId } from './pageEntries.ts';

describe('entryId', () => {
  it('reads the ID from an entry or the address of its page', () => {
    expect(entryId('thinker/plato')).toBe('plato');
    expect(entryId('/schools/stoic/')).toBe('stoic');
  });

  it('finds none in other addresses', () => {
    expect(entryId('/thinkers/')).toBeUndefined();
    expect(entryId(undefined)).toBeUndefined();
  });
});
