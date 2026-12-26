/** Reads entries aloud, one at a time, with the voice of the reader's own browser. */

const LANGUAGE = 'en';
/** What browsers report when told to stop, which is no failure. */
const STOPPED_ERRORS: readonly string[] = ['canceled', 'interrupted'];

export interface ReadingState {
  /** ID of the entry being read, or null. */
  readingId: string | null;
  /** Whether the last try failed, as it does where no voice is installed. */
  hasFailed: boolean;
}

export interface Reader {
  /** The same object until something changes. */
  current: () => ReadingState;
  /** Reads an entry from the start, or stops if it is being read. */
  toggle: (id: string, pieces: readonly string[]) => void;
  stop: () => void;
  /** @returns a function that stops the calls. */
  subscribe: (onChange: () => void) => () => void;
}

/** @param makeUtterance Turns a piece of text into what `synthesis` reads. */
export function createReader(
  synthesis: Pick<SpeechSynthesis, 'speak' | 'cancel'>,
  makeUtterance: (text: string) => SpeechSynthesisUtterance,
): Reader {
  const listeners = new Set<() => void>();
  let state: ReadingState = { readingId: null, hasFailed: false };
  const change = (next: ReadingState) => {
    state = next;
    for (const listener of listeners) listener();
  };
  const stop = () => {
    if (state.readingId === null) return;
    change({ readingId: null, hasFailed: false });
    synthesis.cancel();
  };

  return {
    current: () => state,
    stop,
    toggle: (id, pieces) => {
      const wasReading = state.readingId === id;
      stop();
      if (wasReading || pieces.length === 0) return;
      const reading: ReadingState = { readingId: id, hasFailed: false };
      change(reading);
      pieces.forEach((piece, position) => {
        const utterance = makeUtterance(piece);
        utterance.lang = LANGUAGE;
        utterance.onerror = ({ error }) => {
          // Another reading may have begun since.
          if (state !== reading || STOPPED_ERRORS.includes(error)) return;
          change({ readingId: null, hasFailed: true });
          synthesis.cancel();
        };
        if (position === pieces.length - 1) {
          utterance.onend = () => {
            if (state === reading) change({ readingId: null, hasFailed: false });
          };
        }
        synthesis.speak(utterance);
      });
    },
    subscribe: (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
  };
}

/** What the button that starts and stops the reading of entry `id` says. */
export function listenLabel({ readingId, hasFailed }: ReadingState, id: string): string {
  if (hasFailed) return 'No voice to read with';
  return readingId === id ? 'Stop listening' : 'Listen';
}
