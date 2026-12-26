/**
 * How the site looks and moves, as each reader sets it: theme, contrast, font,
 * text size, colours, images and motion. A choice comes from the page's address
 * (`/?images=off&theme=light`), else from what the reader saved, else is the default.
 * Knows nothing of the page itself; store.ts connects it to one.
 */

/** Every option with its values, the default first, as addresses and storage name them. */
export const DISPLAY_OPTIONS = {
  theme: ['dark', 'light', 'auto'],
  contrast: ['auto', 'standard', 'high'],
  text: ['standard', 'large', 'largest'],
  font: ['standard', 'sans', 'dyslexic'],
  colors: ['standard', 'red-green', 'blue-yellow', 'grayscale'],
  images: ['on', 'off'],
  motion: ['auto', 'full', 'reduced'],
} as const;

export type OptionName = keyof typeof DISPLAY_OPTIONS;
export type Choices = { [Name in OptionName]: (typeof DISPLAY_OPTIONS)[Name][number] };

export const OPTION_NAMES = Object.keys(DISPLAY_OPTIONS) as OptionName[];

export const DEFAULT_CHOICES = Object.fromEntries(
  OPTION_NAMES.map((name) => [name, DISPLAY_OPTIONS[name][0]]),
) as Choices;

/** What the reader's device asks sites for; `auto` follows it. */
export interface DevicePreferences {
  light: boolean;
  moreContrast: boolean;
  reducedMotion: boolean;
}

/** The choices with every `auto` settled: what the page is to look like. */
export interface Display {
  theme: 'dark' | 'light';
  contrast: 'standard' | 'high';
  text: Choices['text'];
  font: Choices['font'];
  colors: Choices['colors'];
  images: Choices['images'];
  motion: 'full' | 'reduced';
}

/** The choices an address names, leaving out any that do not exist. */
export function linkedChoices(query: string): Partial<Choices> {
  const params = new URLSearchParams(query);
  return validChoices(Object.fromEntries(params));
}

/** The choices in stored JSON; none when it is missing or damaged. */
export function storedChoices(json: string | null): Partial<Choices> {
  if (json === null) return {};
  try {
    const stored: unknown = JSON.parse(json);
    return typeof stored === 'object' && stored !== null ? validChoices(stored) : {};
  } catch {
    // Written by something else, or cut short: the defaults are always usable.
    return {};
  }
}

function validChoices(candidates: object): Partial<Choices> {
  const values = candidates as Record<string, unknown>;
  return Object.fromEntries(
    OPTION_NAMES.filter((name) => isChoice(name, values[name])).map((name) => [name, values[name]]),
  );
}

export function isChoice(name: OptionName, value: unknown): boolean {
  return (DISPLAY_OPTIONS[name] as readonly unknown[]).includes(value);
}

/** What the page is to look like on a device with these preferences. */
export function resolveDisplay(choices: Choices, device: DevicePreferences): Display {
  return {
    ...choices,
    theme: choices.theme === 'auto' ? (device.light ? 'light' : 'dark') : choices.theme,
    contrast:
      choices.contrast === 'auto' ? (device.moreContrast ? 'high' : 'standard') : choices.contrast,
    motion:
      choices.motion === 'auto' ? (device.reducedMotion ? 'reduced' : 'full') : choices.motion,
  };
}

/** `address` naming exactly those of `choices` that differ from the defaults, its other parts kept. */
export function addressWith(address: string, choices: Partial<Choices>): string {
  const url = new URL(address);
  for (const name of OPTION_NAMES) {
    const choice = choices[name];
    if (choice === undefined || choice === DEFAULT_CHOICES[name]) url.searchParams.delete(name);
    else url.searchParams.set(name, choice);
  }
  return url.href;
}
