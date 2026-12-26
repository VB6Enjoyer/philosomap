/**
 * The reader's display choices, kept between visits in localStorage.
 *
 * Choices in the address hold for the visit rather than being saved, so opening
 * someone's link does not change the reader's own settings: they are kept in
 * sessionStorage, which follows the tab from page to page. Choosing something
 * in the dialog saves it and takes it out of the address.
 */
import {
  DEFAULT_CHOICES,
  addressWith,
  linkedChoices,
  storedChoices,
  type Choices,
  type OptionName,
} from './options.ts';

const STORAGE_KEY = 'philosomap-display';

type ChoiceStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** The parts of a browser window the store uses. */
export interface StoreEnvironment {
  /** Called rather than read, since browsers that block storage throw on access. */
  saved: () => ChoiceStorage;
  visit: () => ChoiceStorage;
  address: () => string;
  replaceAddress: (address: string) => void;
}

export interface DisplayStore {
  choices: () => Choices;
  /** Saves one choice. */
  choose: <Name extends OptionName>(name: Name, value: Choices[Name]) => void;
  /** Goes back to the defaults and forgets what was saved. */
  reset: () => void;
  /** The page's address with the current choices, to share or bookmark. */
  link: () => string;
}

export function createDisplayStore(environment: StoreEnvironment): DisplayStore {
  const { saved, visit, address, replaceAddress } = environment;
  const linked = linkedChoices(new URL(address()).search);
  // Kept here too, so the choices hold on this page even where nothing can be stored.
  let savedNow = read(saved);
  let visitNow = { ...read(visit), ...linked };
  write(visit, visitNow);

  const choices = () => ({ ...DEFAULT_CHOICES, ...savedNow, ...visitNow });
  const setVisit = (next: Partial<Choices>) => {
    visitNow = next;
    write(visit, visitNow);
    const { search } = new URL(address());
    const stillLinked = Object.fromEntries(
      Object.entries(linkedChoices(search)).filter(([name]) => name in next),
    );
    const updated = addressWith(address(), stillLinked);
    if (updated !== address()) replaceAddress(updated);
  };

  return {
    choices,
    choose: (name, value) => {
      savedNow = { ...savedNow, [name]: value };
      write(saved, savedNow);
      const { [name]: _replaced, ...others } = visitNow;
      setVisit(others);
    },
    reset: () => {
      savedNow = {};
      write(saved, savedNow);
      setVisit({});
    },
    link: () => addressWith(address(), choices()),
  };
}

function read(storage: () => ChoiceStorage): Partial<Choices> {
  try {
    return storedChoices(storage().getItem(STORAGE_KEY));
  } catch {
    // Storage is blocked: the choices then last as long as the page.
    return {};
  }
}

function write(storage: () => ChoiceStorage, choices: Partial<Choices>): void {
  try {
    if (Object.keys(choices).length === 0) storage().removeItem(STORAGE_KEY);
    else storage().setItem(STORAGE_KEY, JSON.stringify(choices));
  } catch {
    // Blocked or full, as above.
  }
}
