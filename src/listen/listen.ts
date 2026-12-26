import { createReader } from './reader.ts';

/** The page's reader, or null in a browser that cannot read aloud. */
export const reader =
  'speechSynthesis' in window
    ? createReader(window.speechSynthesis, (text) => new SpeechSynthesisUtterance(text))
    : null;

// Some browsers would go on reading over the next page.
if (reader) window.addEventListener('pagehide', reader.stop);
