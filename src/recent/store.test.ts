import { describe, expect, it } from 'vitest';
import { createRecentStore, RECENT_LIMIT } from './store.ts';

function memoryStorage(saved?: string) {
  const items = new Map<string, string>(saved ? [['philosomap-recent', saved]] : []);
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

describe('createRecentStore', () => {
  it('remembers entries on the next visit, the last one opened first', () => {
    const storage = memoryStorage();
    const store = createRecentStore(() => storage);
    store.add('plato');
    store.add('stoicism');
    expect(createRecentStore(() => storage).current().ids).toEqual(['stoicism', 'plato']);
  });

  it('moves an entry opened again to the front rather than listing it twice', () => {
    const store = createRecentStore(memoryStorage);
    for (const id of ['plato', 'hayek', 'plato']) store.add(id);
    expect(store.current().ids).toEqual(['plato', 'hayek']);
  });

  it('forgets the oldest beyond its limit', () => {
    const storage = memoryStorage();
    const store = createRecentStore(() => storage);
    for (let count = 0; count <= RECENT_LIMIT; count++) store.add(`thinker-${count}`);
    expect(store.current().ids).toHaveLength(RECENT_LIMIT);
    expect(store.current().ids).not.toContain('thinker-0');
  });

  it('forgets all of them when cleared', () => {
    const storage = memoryStorage();
    const store = createRecentStore(() => storage);
    store.add('plato');
    store.clear();
    expect(createRecentStore(() => storage).current().ids).toEqual([]);
  });

  it('leaves out what is not an ID', () => {
    const saved = '{"ids":["plato",3,"<b>","plato"]}';
    expect(createRecentStore(() => memoryStorage(saved)).current().ids).toEqual(['plato']);
  });
});
