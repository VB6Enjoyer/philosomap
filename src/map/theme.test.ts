import { describe, expect, it } from 'vitest';
import { contrastRatio, oklabDistance } from './testing/colors.ts';
import { BACKGROUND_COLOR, ERA_COLORS } from './theme.ts';

/** Initials on a node are drawn in white (see avatar.ts). */
const INITIALS_COLOR = '#ffffff';
/**
 * Smallest OKLab distance between two era colours. About 0.02 is barely
 * noticeable side by side; 0.1 keeps small nodes apart at a glance.
 */
const MIN_ERA_COLOR_DIFFERENCE = 0.1;
/** WCAG's minimum for large text and for graphics against their surroundings. */
const MIN_CONTRAST = 3;

describe('era colours', () => {
  it('differ clearly from one another', () => {
    for (const [index, first] of ERA_COLORS.entries()) {
      for (const second of ERA_COLORS.slice(index + 1)) {
        expect(
          oklabDistance(first, second),
          `${first} and ${second} look alike`,
        ).toBeGreaterThanOrEqual(MIN_ERA_COLOR_DIFFERENCE);
      }
    }
  });

  it('keep white initials readable', () => {
    for (const color of ERA_COLORS) {
      expect(contrastRatio(color, INITIALS_COLOR), color).toBeGreaterThanOrEqual(MIN_CONTRAST);
    }
  });

  it('stand out from the background', () => {
    for (const color of ERA_COLORS) {
      expect(contrastRatio(color, BACKGROUND_COLOR), color).toBeGreaterThanOrEqual(MIN_CONTRAST);
    }
  });
});
