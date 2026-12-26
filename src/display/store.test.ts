import { describe, expect, it } from 'vitest';
import { DEFAULT_CHOICES } from './options.ts';
import { createDisplayStore, type StoreEnvironment } from './store.ts';

const MAP = 'https://example.org/';

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

/** A browser tab: pages opened in it share both storages. */
function openTab(saved = memoryStorage()) {
  const visit = memoryStorage();
  let address = MAP;
  const environment: StoreEnvironment = {
    saved: () => saved,
    visit: () => visit,
    address: () => address,
    replaceAddress: (next) => (address = next),
  };
  return {
    saved,
    address: () => address,
    open: (next: string) => {
      address = next;
      return createDisplayStore(environment);
    },
  };
}

describe('createDisplayStore', () => {
  it('starts with the defaults', () => {
    expect(openTab().open(MAP).choices()).toEqual(DEFAULT_CHOICES);
  });

  it('remembers a choice on the next visit', () => {
    const tab = openTab();
    tab.open(MAP).choose('theme', 'light');
    expect(openTab(tab.saved).open(MAP).choices().theme).toBe('light');
  });

  it("puts a link's options before the saved ones, without saving them", () => {
    const tab = openTab();
    tab.open(MAP).choose('images', 'on');
    expect(tab.open(`${MAP}?images=off`).choices().images).toBe('off');
    expect(openTab(tab.saved).open(MAP).choices().images).toBe('on');
  });

  it("keeps a link's options on the pages opened from it", () => {
    const tab = openTab();
    tab.open(`${MAP}?images=off`);
    expect(tab.open(`${MAP}thinkers/plato/`).choices().images).toBe('off');
  });

  it('replaces an option from the link, and in the address, once the reader chooses', () => {
    const tab = openTab();
    const store = tab.open(`${MAP}?images=off&theme=light#/thinker/plato`);
    store.choose('images', 'on');
    expect(store.choices()).toMatchObject({ images: 'on', theme: 'light' });
    expect(tab.address()).toBe(`${MAP}?theme=light#/thinker/plato`);
    expect(tab.open(tab.address()).choices().images).toBe('on');
  });

  it('forgets saved and linked options on reset', () => {
    const tab = openTab();
    const store = tab.open(`${MAP}?images=off`);
    store.choose('theme', 'light');
    store.reset();
    expect(store.choices()).toEqual(DEFAULT_CHOICES);
    expect(tab.address()).toBe(MAP);
    expect(openTab(tab.saved).open(MAP).choices()).toEqual(DEFAULT_CHOICES);
  });

  it('links to the page with the current options', () => {
    const store = openTab().open(`${MAP}#/thinker/plato`);
    store.choose('images', 'off');
    expect(store.link()).toBe(`${MAP}?images=off#/thinker/plato`);
  });

  it('still works, for as long as the page is open, where storage is blocked', () => {
    const blocked = () => {
      throw new Error('SecurityError');
    };
    const store = createDisplayStore({
      saved: blocked,
      visit: blocked,
      address: () => `${MAP}?images=off`,
      replaceAddress: () => {},
    });
    store.choose('theme', 'light');
    expect(store.choices()).toMatchObject({ images: 'off', theme: 'light' });
  });
});
