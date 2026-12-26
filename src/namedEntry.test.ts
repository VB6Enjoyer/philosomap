import { describe, expect, it } from 'vitest';
import type { MapConcept, MapSchool, MapThinker } from './data/schema.ts';
import { findEntry } from './namedEntry.ts';

describe('findEntry', () => {
  const index = {
    thinkers: new Map([['zeno', { id: 'zeno', name: 'Zeno' } as MapThinker]]),
    schools: new Map([['stoic', { id: 'stoic', name: 'Stoicism' } as MapSchool]]),
    concepts: new Map([['logos', { id: 'logos', name: 'Logos' } as MapConcept]]),
  };

  it('names an entry and says its kind', () => {
    expect(['zeno', 'stoic', 'logos'].map((id) => findEntry(index, id))).toEqual([
      { kind: 'thinker', id: 'zeno', name: 'Zeno' },
      { kind: 'school', id: 'stoic', name: 'Stoicism' },
      { kind: 'concept', id: 'logos', name: 'Logos' },
    ]);
  });

  it('finds none for an ID that is not in the data', () => {
    expect(findEntry(index, 'nobody')).toBeUndefined();
  });
});
