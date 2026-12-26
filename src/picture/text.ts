/** Text laid out for a picture, where no browser breaks the lines. */
import { textWidth } from '../map/textWidth.ts';

/**
 * Breaks `text` between words into lines at most `maxWidth` pixels wide. A word
 * wider than that has a line of its own.
 *
 * @param font A CSS font shorthand whose size is in pixels.
 */
export function wrapText(text: string, maxWidth: number, font: string): string[] {
  const lines: string[] = [];
  let line = '';
  // Measured word by word: long texts would otherwise be measured over and over.
  let width = 0;
  const space = textWidth(' ', font);
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const wordWidth = textWidth(word, font);
    if (line !== '' && width + space + wordWidth > maxWidth) {
      lines.push(line);
      line = '';
      width = 0;
    }
    width += line === '' ? wordWidth : space + wordWidth;
    line = line === '' ? word : `${line} ${word}`;
  }
  if (line !== '') lines.push(line);
  return lines;
}
