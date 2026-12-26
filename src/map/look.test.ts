import { describe, expect, it } from 'vitest';
import { DEFAULT_DISPLAY } from '../display/current.ts';
import { mapLook } from './look.ts';
import { NODE_LABEL_FONT_FAMILY, NODE_LABEL_SIZE } from './theme.ts';

describe('mapLook', () => {
  it("is the map's own look by default", () => {
    expect(mapLook(DEFAULT_DISPLAY)).toMatchObject({
      portraits: true,
      label: { family: NODE_LABEL_FONT_FAMILY, size: NODE_LABEL_SIZE },
      textScale: 1,
    });
  });

  it('enlarges names with the text', () => {
    const { label } = mapLook({ ...DEFAULT_DISPLAY, text: 'largest' });
    expect(label.size).toBe(NODE_LABEL_SIZE * 1.5);
  });

  it('writes names in the chosen font', () => {
    expect(mapLook({ ...DEFAULT_DISPLAY, font: 'dyslexic' }).label.family).toContain(
      'OpenDyslexic',
    );
  });

  it('backs names only where lines may be as dark or as light as they are', () => {
    expect(mapLook(DEFAULT_DISPLAY).hasLabelBackground).toBe(false);
    expect(mapLook({ ...DEFAULT_DISPLAY, theme: 'light' }).hasLabelBackground).toBe(true);
    expect(mapLook({ ...DEFAULT_DISPLAY, colors: 'grayscale' }).hasLabelBackground).toBe(true);
  });

  it('leaves portraits out when images are off', () => {
    expect(mapLook({ ...DEFAULT_DISPLAY, images: 'off' }).portraits).toBe(false);
  });
});
