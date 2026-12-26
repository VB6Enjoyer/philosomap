/** Turns preview cards into PNG with resvg, using the fonts kept in ./fonts. */
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { CARD_FONT_FAMILY } from './card.ts';
import { indexedPng } from './indexedPng.ts';

/** Noto Serif (SIL Open Font License, see fonts/OFL.txt): build machines may have no fonts. */
const FONT_FILES = ['NotoSerif-Regular.ttf', 'NotoSerif-Bold.ttf'].map((file) =>
  path.join(import.meta.dirname, 'fonts', file),
);

export function svgToPng(svg: string): Buffer {
  const resvg = new Resvg(svg, {
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: CARD_FONT_FAMILY },
  });
  const image = resvg.render();
  return indexedPng(image) ?? image.asPng();
}
