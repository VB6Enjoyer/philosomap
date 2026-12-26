import { describe, expect, it, vi } from 'vitest';
import { NO_FAVORITES, createFavoriteStore } from './store.ts';

function memoryStorage(saved?: string) {
  const items = new Map<string, string>(saved ? [['philosomap-favorites', saved]] : []);
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

describe('createFavoriteStore', () => {
  it('starts with none', () => {
    expect(createFavoriteStore(memoryStorage).current()).toEqual(NO_FAVORITES);
  });

  it('remembers starred entries on the next visit, in the order they were added', () => {
    const storage = memoryStorage();
    const store = createFavoriteStore(() => storage);
    store.toggle('plato');
    store.toggle('hayek');
    expect(createFavoriteStore(() => storage).current().ids).toEqual(['plato', 'hayek']);
  });

  it('removes an entry starred again', () => {
    const store = createFavoriteStore(memoryStorage);
    store.toggle('plato');
    store.toggle('plato');
    expect(store.current().ids).toEqual([]);
  });

  it('adds several after those already there, none twice', () => {
    const store = createFavoriteStore(memoryStorage);
    store.toggle('plato');
    store.add(['hayek', 'plato', 'kant']);
    expect(store.current().ids).toEqual(['plato', 'hayek', 'kant']);
  });

  it('remembers whether they are always shown', () => {
    const storage = memoryStorage();
    createFavoriteStore(() => storage).setAlwaysShown(false);
    expect(createFavoriteStore(() => storage).current().alwaysShown).toBe(false);
  });

  it('keeps what another tab added in the meantime', () => {
    const storage = memoryStorage();
    const [here, there] = [createFavoriteStore(() => storage), createFavoriteStore(() => storage)];
    there.toggle('plato');
    here.toggle('hayek');
    expect(here.current().ids).toEqual(['plato', 'hayek']);
  });

  it('tells its listeners of changes, here and in another tab, until they stop', () => {
    const storage = memoryStorage();
    const [here, there] = [createFavoriteStore(() => storage), createFavoriteStore(() => storage)];
    const onChange = vi.fn();
    const stop = here.subscribe(onChange);
    here.toggle('plato');
    there.toggle('hayek');
    here.reload();
    here.reload();
    expect(onChange).toHaveBeenCalledTimes(2);
    stop();
    here.toggle('plato');
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('works as long as the page where storage is blocked', () => {
    const store = createFavoriteStore(() => {
      throw new Error('blocked');
    });
    store.toggle('plato');
    store.toggle('hayek');
    store.reload();
    expect(store.current().ids).toEqual(['plato', 'hayek']);
  });

  it('ignores what is not an ID, twice there, or not readable', () => {
    const mixed = '{"ids":["plato","plato",3,"<b>"],"alwaysShown":"yes"}';
    expect(createFavoriteStore(() => memoryStorage(mixed)).current()).toEqual({
      ids: ['plato'],
      alwaysShown: true,
    });
    for (const broken of ['{oops', '7', '{"ids":"plato"}']) {
      expect(createFavoriteStore(() => memoryStorage(broken)).current().ids).toEqual([]);
    }
  });
});
