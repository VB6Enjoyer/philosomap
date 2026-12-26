/**
 * Lays out the picture of an entry's connections: the entry in the middle, and
 * round it a sector for each kind of relation, the most canonical thinkers
 * nearest. Drawn for the page rather than taken from the map, where the
 * connections of one thinker can be spread over all of it.
 */
import type { Confidence } from '../data/schema.ts';
import { SpatialGrid, grow, type Box } from '../map/labelPlacement.ts';
import { textWidth } from '../map/textWidth.ts';
import { wrapText } from './text.ts';

export interface PictureNode {
  id: string;
  name: string;
  /** 1 = canonical … 4 = minor. */
  tier: number;
  /** Orders entries within a sector; those without a year come last. */
  year: number | undefined;
  color: string;
  /** Address of a portrait; without one, a disc of `color` has the initials of the name. */
  image: string | null;
  shape: 'circle' | 'square';
}

export interface PictureLink {
  node: PictureNode;
  confidence: Confidence;
}

export interface PictureGroup {
  /** How the relation reads from the middle, such as "Influenced by". */
  label: string;
  color: string;
  links: readonly PictureLink[];
}

export interface PlacedLink extends PictureLink {
  color: string;
  /** Middle of its disc, from the middle of the picture. */
  x: number;
  y: number;
  radius: number;
  /** Its name, a line at a time, written under the disc. */
  lines: string[];
}

export interface PlacedHeading {
  text: string;
  color: string;
  box: Box;
}

export interface ConnectionsLayout {
  links: PlacedLink[];
  headings: PlacedHeading[];
  /** What it all covers, from the middle of the picture. */
  bounds: Box;
}

export const NAME_SIZE = 13;
export const NAME_LINE_HEIGHT = 15;
/** Pixels between a disc and the name under it. */
export const NAME_MARGIN = 4;
export const HEADING_SIZE = 15;
const HEADING_HEIGHT = 26;
export const HEADING_PADDING = 12;
const NAME_MAX_WIDTH = 116;
/** Pixels kept between entries. */
const ENTRY_GAP = 10;
const RADII = [30, 26, 22, 19] as const;
/** Half the side of a concept's or school's square, which holds no portrait. */
const SQUARE_RADIUS = 13;

/** Pixels an entry moves out along its ray while its place is taken. */
const RAY_STEP = 6;
/** Pictures are wider than tall, like the screens they are looked at on. */
const WIDTH_STRETCH = 1.35;
/** The least part of the circle a group gets, however few its entries, so that its heading fits. */
const MIN_SECTOR_SHARE = 0.05;
const TOP = -Math.PI / 2;

/**
 * @param centre Half the size of what is drawn in the middle, which everything else stays out of.
 * @param fontFamily What names and headings are written in.
 */
export function layoutConnections(
  groups: readonly PictureGroup[],
  centre: { halfWidth: number; halfHeight: number },
  fontFamily: string,
): ConnectionsLayout {
  const taken = new SpatialGrid();
  const middle: Box = {
    left: -centre.halfWidth,
    top: -centre.halfHeight,
    right: centre.halfWidth,
    bottom: centre.halfHeight,
  };
  taken.add(middle);
  const sectors = sectorsOf(groups);

  // Before any entry, so that each stands at the start of its sector.
  const headings = sectors.map(({ group, start, end }) => {
    const text = `${group.label} (${group.links.length})`;
    const halfWidth = textWidth(text, `600 ${HEADING_SIZE}px ${fontFamily}`) / 2 + HEADING_PADDING;
    const box = placeOnRay(taken, (start + end) / 2, {
      left: -halfWidth,
      right: halfWidth,
      top: -HEADING_HEIGHT / 2,
      bottom: HEADING_HEIGHT / 2,
    }).box;
    return { text, color: group.color, box };
  });

  const links = inFillingOrder(sectors).map(({ link, angle, color }): PlacedLink => {
    const radius = radiusOf(link.node);
    const lines = wrapText(link.node.name, NAME_MAX_WIDTH, `${NAME_SIZE}px ${fontFamily}`);
    const unplaced = { ...link, color, x: 0, y: 0, radius, lines };
    const { x, y } = placeOnRay(taken, angle, linkBox(unplaced, fontFamily));
    return { ...unplaced, x, y };
  });

  return { links, headings, bounds: boundsOf(middle, headings, links, fontFamily) };
}

function radiusOf({ tier, shape }: PictureNode): number {
  if (shape === 'square') return SQUARE_RADIUS;
  return RADII[Math.min(Math.max(tier, 1), RADII.length) - 1] as number;
}

interface Sector {
  group: PictureGroup;
  start: number;
  end: number;
}

/** Shares the circle among the groups by their entries, clockwise from the top. */
function sectorsOf(groups: readonly PictureGroup[]): Sector[] {
  const total = groups.reduce((sum, { links }) => sum + links.length, 0);
  const weights = groups.map(({ links }) => Math.max(links.length, total * MIN_SECTOR_SHARE));
  const whole = weights.reduce((sum, weight) => sum + weight, 0);
  let start = TOP;
  return groups.map((group, index) => {
    const end = start + (2 * Math.PI * (weights[index] as number)) / whole;
    const sector = { group, start, end };
    start = end;
    return sector;
  });
}

interface Ray {
  link: PictureLink;
  angle: number;
  color: string;
}

/**
 * Every entry with the direction it lies in, in the order to place them: the
 * most canonical first, since the first get the places nearest the middle, and
 * from all sectors in turn, so that they fill at the same pace. Round a sector,
 * entries go from the earliest born to the latest.
 */
function inFillingOrder(sectors: readonly Sector[]): Ray[] {
  return sectors
    .flatMap(({ group, start, end }) => {
      const count = group.links.length;
      const byYear = [...group.links].sort(
        (left, right) =>
          (left.node.year ?? Infinity) - (right.node.year ?? Infinity) || compareIds(left, right),
      );
      return byYear
        .map((link, position) => ({
          link,
          angle: start + ((end - start) * (position + 0.5)) / count,
          color: group.color,
        }))
        .sort(
          (left, right) =>
            left.link.node.tier - right.link.node.tier || compareIds(left.link, right.link),
        )
        .map((ray, rank) => ({ ray, turn: rank / (end - start) }));
    })
    .sort((left, right) => left.turn - right.turn)
    .map(({ ray }) => ray);
}

function compareIds(left: PictureLink, right: PictureLink): number {
  return left.node.id.localeCompare(right.node.id);
}

/** Moves `shape` out from the middle in the direction `angle` to the first free place, and takes it. */
function placeOnRay(
  taken: SpatialGrid,
  angle: number,
  shape: Box,
): { x: number; y: number; box: Box } {
  for (let distance = 0; ; distance += RAY_STEP) {
    const x = distance * Math.cos(angle) * WIDTH_STRETCH;
    const y = distance * Math.sin(angle);
    const box = {
      left: x + shape.left,
      right: x + shape.right,
      top: y + shape.top,
      bottom: y + shape.bottom,
    };
    const padded = grow(box, ENTRY_GAP / 2);
    if (taken.overlapsAny(padded)) continue;
    taken.add(padded);
    return { x, y, box };
  }
}

/** The smallest box that holds the middle, the headings and the entries with their names. */
function boundsOf(
  middle: Box,
  headings: readonly PlacedHeading[],
  links: readonly PlacedLink[],
  fontFamily: string,
): Box {
  const boxes = [
    middle,
    ...headings.map(({ box }) => box),
    ...links.map((link) => linkBox(link, fontFamily)),
  ];
  return boxes.reduce((bounds, box) => ({
    left: Math.min(bounds.left, box.left),
    top: Math.min(bounds.top, box.top),
    right: Math.max(bounds.right, box.right),
    bottom: Math.max(bounds.bottom, box.bottom),
  }));
}

/** What an entry covers: its disc and the name under it. */
export function linkBox({ x, y, radius, lines }: PlacedLink, fontFamily: string): Box {
  const nameWidth = Math.max(
    ...lines.map((line) => textWidth(line, `${NAME_SIZE}px ${fontFamily}`)),
  );
  const halfWidth = Math.max(radius, nameWidth / 2);
  return {
    left: x - halfWidth,
    right: x + halfWidth,
    top: y - radius,
    bottom: y + radius + NAME_MARGIN + lines.length * NAME_LINE_HEIGHT,
  };
}
