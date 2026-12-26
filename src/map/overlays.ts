/**
 * What is written on the map besides its nodes: years and school lanes on the
 * timeline, birthplaces on the geography layout. Works out what fits and where,
 * for the page and for pictures of the map alike.
 */
import type { Position } from '../data/schema.ts';
import { formatDate } from '../format/dates.ts';
import type { Place } from './geography.ts';
import { placeLabels, type Box } from './labelPlacement.ts';
import type { MapLook } from './look.ts';
import { textWidth } from './textWidth.ts';
import {
  centuryTicks,
  spacedTicks,
  UNAFFILIATED_LANE,
  yearToX,
  type TimelineLayout,
} from './timeline.ts';

/** Where a point of the layout is drawn, in pixels. */
export type Projection = (position: Position) => Position;

/** Least distance between century gridlines, so their year labels never touch. */
const MIN_TICK_SPACING = 64;
/** Lane labels as styled by `.timeline-lane`, at standard text size: 0.8rem italic serif, ending 1.5rem left of the lane. */
export const LANE_LABEL_SIZE = 12.8;
export const LANE_LABEL_OFFSET = 24;
const LANE_LABEL_HEIGHT = 18;
/** Place labels as styled by `.place-label`, at standard text size: 10px semibold sans, upper case, 0.1em apart. */
export const PLACE_LABEL_SIZE = 10;
export const PLACE_LABEL_LETTER_SPACING = 1;
const PLACE_LABEL_HEIGHT = 12;
/** Pixels between a place's lowest thinker and its label. */
const PLACE_LABEL_OFFSET = 4;
/** Pixels kept clear between two place labels. */
const PLACE_LABEL_GAP = 8;

export interface TimelineMarks {
  ticks: { year: number; label: string; x: number }[];
  /** Schools, each with the point its label is to the left of. */
  lanes: { id: string; label: string; anchor: Position }[];
}

/** The century lines and lane labels with room for them. */
export function timelineMarks(
  timeline: TimelineLayout,
  project: Projection,
  look: Pick<MapLook, 'label' | 'textScale'>,
): TimelineMarks {
  const ticks = centuryTicks(timeline.yearRange.first, timeline.yearRange.last).map((year) => ({
    year,
    label: formatDate({ year }),
    x: project({ x: yearToX(year), y: 0 }).x,
  }));
  const shownYears = new Set(spacedTicks(ticks, MIN_TICK_SPACING));
  const lanes = timeline.lanes.map(({ id, label, startX, y }) => ({
    id,
    label,
    anchor: project({ x: startX, y }),
  }));
  const shownLanes = placeLabels(
    // School lanes before the catch-all "No school" ones.
    [...lanes]
      .sort((left, right) => Number(isUnaffiliated(left.id)) - Number(isUnaffiliated(right.id)))
      .map((lane) => ({ id: lane.id, box: laneLabelBox(lane.label, lane.anchor, look) })),
  );
  return {
    ticks: ticks.filter(({ year }) => shownYears.has(year)),
    lanes: lanes.filter(({ id }) => shownLanes.has(id)),
  };
}

function isUnaffiliated(laneId: string): boolean {
  return laneId.startsWith(`${UNAFFILIATED_LANE}:`);
}

/** Where a lane label is drawn: to the left of its anchor, centred on it (see `.timeline-lane`). */
export function laneLabelBox(
  name: string,
  anchor: Position,
  { label, textScale }: Pick<MapLook, 'label' | 'textScale'>,
): Box {
  const right = anchor.x - LANE_LABEL_OFFSET * textScale;
  const halfHeight = (LANE_LABEL_HEIGHT * textScale) / 2;
  const font = `italic ${LANE_LABEL_SIZE * textScale}px ${label.family}`;
  return {
    left: right - textWidth(name, font),
    top: anchor.y - halfHeight,
    right,
    bottom: anchor.y + halfHeight,
  };
}

/** What a thinker covers: their circle and, when drawn, their name. */
export interface ThinkerBoxes {
  disc: Box;
  name: Box | null;
}

export interface PlaceMark {
  id: string;
  name: string;
  box: Box;
}

/**
 * The names of birthplaces to write under their thinkers. A label is left out
 * when none of its thinkers is drawn, or when it would overlap a thinker, a
 * thinker's name, or the label of a place where more of the thinkers shown
 * were born.
 *
 * @param places Those to keep first when labels collide, first.
 * @param boxesOf What a thinker covers, or null for one who is not drawn.
 */
export function placeMarks(
  places: readonly Place[],
  boxesOf: (thinkerId: string) => ThinkerBoxes | null,
  viewport: { width: number; height: number },
  look: Pick<MapLook, 'sansFamily' | 'textScale'>,
): PlaceMark[] {
  const thinkerBoxes: Box[] = [];
  const labels: PlaceMark[] = [];
  for (const place of places) {
    const drawn = place.thinkers.flatMap((id) => boxesOf(id) ?? []);
    if (drawn.length === 0) continue;
    for (const thinker of drawn) {
      thinkerBoxes.push(thinker.disc);
      if (thinker.name) thinkerBoxes.push(thinker.name);
    }
    const box = placeLabelBox(
      place.name,
      drawn.map(({ disc }) => disc),
      look,
    );
    const onScreen =
      box.right > 0 && box.left < viewport.width && box.bottom > 0 && box.top < viewport.height;
    if (onScreen) labels.push({ id: place.id, name: place.name, box });
  }
  const shown = placeLabels(labels, { gap: PLACE_LABEL_GAP, obstacles: thinkerBoxes });
  return labels.filter(({ id }) => shown.has(id));
}

/** Where a place label is drawn: centred under the thinkers born there. */
function placeLabelBox(
  name: string,
  thinkers: readonly Box[],
  { sansFamily, textScale }: Pick<MapLook, 'sansFamily' | 'textScale'>,
): Box {
  const text = name.toUpperCase();
  const font = `600 ${PLACE_LABEL_SIZE * textScale}px ${sansFamily}`;
  const width = textWidth(text, font) + PLACE_LABEL_LETTER_SPACING * textScale * text.length;
  const middle =
    (Math.min(...thinkers.map(({ left }) => left)) +
      Math.max(...thinkers.map(({ right }) => right))) /
    2;
  const top = Math.max(...thinkers.map(({ bottom }) => bottom)) + PLACE_LABEL_OFFSET;
  return {
    left: middle - width / 2,
    top,
    right: middle + width / 2,
    bottom: top + PLACE_LABEL_HEIGHT * textScale,
  };
}
