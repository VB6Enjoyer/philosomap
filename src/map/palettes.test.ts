import { describe, expect, it } from 'vitest';
import { DISPLAY_OPTIONS, type Display } from '../display/options.ts';
import { eraColorIn, paletteOf } from './palettes.ts';
import { closestPair, contrastRatio, type Sight } from './testing/colors.ts';
import { CONCEPT_COLOR, ERA_COLORS, RELATION_STYLES } from './theme.ts';

/** As in public/display.css; high contrast backgrounds are further still from the colours. */
const BACKGROUNDS: Record<Display['theme'], string> = { dark: '#0e1117', light: '#faf8f3' };
/** WCAG's minimum for graphics, and for text. */
const MIN_GRAPHIC_CONTRAST = 3;
const MIN_TEXT_CONTRAST = 4.5;
/** Of the OKLab distances in theme.test.ts, what relations keep for each sight. */
const MIN_RELATION_DIFFERENCE = 0.1;
/** Fifteen eras cannot all stay far apart in what two cones see; this is a noticeable step. */
const MIN_ERA_DIFFERENCE = 0.05;

const SIGHTS: Record<Display['colors'], readonly Sight[]> = {
  standard: ['full'],
  'red-green': ['full', 'protanopia', 'deuteranopia'],
  'blue-yellow': ['full', 'tritanopia'],
  grayscale: ['full'],
};

const PALETTES = (['dark', 'light'] as const).flatMap((theme) =>
  DISPLAY_OPTIONS.colors.map((colors) => ({ theme, colors })),
);

describe.each(PALETTES)('the $theme palette for $colors vision', ({ theme, colors }) => {
  const palette = paletteOf({ theme, colors });
  const relations = Object.values(palette.relations);
  const background = BACKGROUNDS[theme];

  it.each(SIGHTS[colors])('keeps relations apart as seen with %s', (sight) => {
    expect(closestPair(relations, sight)).toBeGreaterThanOrEqual(MIN_RELATION_DIFFERENCE);
  });

  it('stands out from the background', () => {
    for (const color of [...relations, ...palette.eras, palette.concept]) {
      expect(contrastRatio(color, background), color).toBeGreaterThanOrEqual(MIN_GRAPHIC_CONTRAST);
    }
  });

  it('keeps names readable, pointed at or not', () => {
    expect(contrastRatio(palette.label, background)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    expect(contrastRatio(palette.label, palette.labelBackdrop)).toBeGreaterThanOrEqual(
      MIN_TEXT_CONTRAST,
    );
  });

  it('has a colour for every era', () => {
    expect(palette.eras).toHaveLength(ERA_COLORS.length);
  });
});

describe.each(['dark', 'light'] as const)('eras in the %s palettes', (theme) => {
  it.each(['red-green', 'blue-yellow'] as const)('stay apart in %s vision', (colors) => {
    for (const sight of SIGHTS[colors]) {
      const { eras } = paletteOf({ theme, colors });
      expect(closestPair(eras, sight), sight).toBeGreaterThanOrEqual(MIN_ERA_DIFFERENCE);
    }
  });
});

describe('paletteOf', () => {
  it("is the theme's own colours by default, which link previews share", () => {
    const palette = paletteOf({ theme: 'dark', colors: 'standard' });
    expect(palette.eras).toEqual(ERA_COLORS);
    expect(palette.concept).toBe(CONCEPT_COLOR);
    expect(palette.relations.critiqued).toBe(RELATION_STYLES.critiqued.color);
  });

  it('draws a critique of a concept like a critique of a thinker', () => {
    const palette = paletteOf({ theme: 'light', colors: 'red-green' });
    expect(palette.roles.critiqued).toBe(palette.relations.critiqued);
  });
});

describe('eraColorIn', () => {
  it('starts over when there are more eras than colours', () => {
    const palette = paletteOf({ theme: 'dark', colors: 'standard' });
    expect(eraColorIn(palette, ERA_COLORS.length)).toBe(ERA_COLORS[0]);
  });
});
