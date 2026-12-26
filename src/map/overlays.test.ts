import { describe, expect, it } from 'vitest';
import { DEFAULT_DISPLAY } from '../display/current.ts';
import type { Place } from './geography.ts';
import type { Box } from './labelPlacement.ts';
import { mapLook } from './look.ts';
import { placeMarks, timelineMarks } from './overlays.ts';
import type { TimelineLayout } from './timeline.ts';

const LOOK = mapLook(DEFAULT_DISPLAY);

describe('timelineMarks', () => {
  const timeline: TimelineLayout = {
    positions: {},
    lanes: [
      { id: 'unaffiliated:ancient', label: 'No school', startX: 0, y: 0 },
      { id: 'stoic', label: 'Stoicism', startX: 0, y: 4 },
      { id: 'cynic', label: 'Cynicism', startX: 0, y: 200 },
    ],
    yearRange: { first: 1, last: 300 },
    openingIds: [],
  };

  it('keeps year labels from touching, whatever the zoom', () => {
    const far = timelineMarks(timeline, ({ x, y }) => ({ x: x / 100, y }), LOOK);
    expect(far.ticks).toHaveLength(1);
  });

  it('drops the label of those without a school when it would cover a school’s', () => {
    const { lanes } = timelineMarks(timeline, (position) => position, LOOK);
    expect(lanes.map(({ label }) => label)).toEqual(['Stoicism', 'Cynicism']);
  });
});

describe('placeMarks', () => {
  const viewport = { width: 500, height: 500 };
  const place = (id: string, thinkers: string[]) =>
    ({ id, name: id, thinkers }) as unknown as Place;
  const disc = (x: number, y: number): Box => ({
    ...{ left: x - 5, right: x + 5, top: y - 5, bottom: y + 5 },
  });

  it('names a birthplace under its thinkers', () => {
    const [athens] = placeMarks(
      [place('Athens', ['plato', 'solon'])],
      (id) => ({ disc: id === 'plato' ? disc(200, 200) : disc(220, 210), name: null }),
      viewport,
      LOOK,
    );
    expect((athens!.box.left + athens!.box.right) / 2).toBe(210);
    expect(athens!.box.top).toBeGreaterThan(215);
  });

  it('leaves out places whose thinkers are not drawn, or that would cover another thinker', () => {
    const places = [
      place('Athens', ['plato']),
      place('Elea', ['zeno']),
      place('Miletus', ['thales']),
    ];
    const boxes: Record<string, Box> = { plato: disc(200, 200), thales: disc(200, 212) };
    const marks = placeMarks(
      places,
      (id) => (boxes[id] ? { disc: boxes[id], name: null } : null),
      viewport,
      LOOK,
    );
    expect(marks.map(({ name }) => name)).toEqual(['Miletus']);
  });
});
