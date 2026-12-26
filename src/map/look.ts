/** How the map is drawn for the reader's display options, beyond what the stylesheet sets. */
import type { Display } from '../display/options.ts';
import type { LabelFont } from './nodeLabels.ts';
import { paletteOf, type Palette } from './palettes.ts';
import { NODE_LABEL_FONT_FAMILY, NODE_LABEL_SIZE } from './theme.ts';

export interface MapLook {
  palette: Palette;
  /** Whether thinkers show their portraits; without, all show their initials. */
  portraits: boolean;
  label: LabelFont;
  /** Whether names have a background, to be read over the lines they cross. */
  hasLabelBackground: boolean;
  /** Letters that ignore the font option, as place names do unless it sets one. */
  sansFamily: string;
  /** How much larger than standard text is; the stylesheet enlarges the rest as much. */
  textScale: number;
}

const SANS_FAMILY = "system-ui, -apple-system, 'Segoe UI', sans-serif";
export const DYSLEXIC_FAMILY = 'OpenDyslexic';
/** The same families as public/display.css gives the page. */
const LABEL_FAMILIES: Record<Display['font'], string> = {
  standard: NODE_LABEL_FONT_FAMILY,
  sans: SANS_FAMILY,
  dyslexic: `${DYSLEXIC_FAMILY}, sans-serif`,
};
/** The same sizes as public/display.css gives the page. */
const TEXT_SCALES: Record<Display['text'], number> = { standard: 1, large: 1.25, largest: 1.5 };

export function mapLook(display: Display): MapLook {
  const textScale = TEXT_SCALES[display.text];
  const family = LABEL_FAMILIES[display.font];
  return {
    palette: paletteOf(display),
    portraits: display.images === 'on',
    // Only the standard dark colours are all unlike the names' own.
    hasLabelBackground:
      display.theme === 'light' || display.contrast === 'high' || display.colors !== 'standard',
    label: { family, size: NODE_LABEL_SIZE * textScale },
    sansFamily: display.font === 'dyslexic' ? family : SANS_FAMILY,
    textScale,
  };
}
