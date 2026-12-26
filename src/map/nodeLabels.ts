/** Which thinkers' names the map draws, so that no two names overlap. */
import { placeLabels, type Box } from './labelPlacement.ts';
import { textWidth } from './textWidth.ts';
import { NODE_LABEL_FONT_FAMILY, NODE_LABEL_SIZE } from './theme.ts';

/** What names on the map are written in. */
export interface LabelFont {
  family: string;
  /** In pixels. */
  size: number;
}

const STANDARD_FONT: LabelFont = { family: NODE_LABEL_FONT_FAMILY, size: NODE_LABEL_SIZE };

/** A drawn node, in screen pixels. */
export interface LabelledNode {
  id: string;
  label: string;
  tier: number;
  x: number;
  y: number;
  radius: number;
}

export interface NodeLabelOptions {
  /** Nodes drawn smaller than this radius get no label. */
  minRadius: number;
  viewport: { width: number; height: number };
  /** Screen boxes no other label may overlap, such as panels drawn over the map. */
  obstacles?: readonly Box[];
  /**
   * Nodes whose label is drawn whatever it overlaps, such as the selected
   * thinker; the others make room for them.
   */
  kept?: ReadonlySet<string>;
  /**
   * Nodes labelled before the others, at any size and even over other nodes,
   * such as the reader's favorites; only their own labels must not overlap.
   */
  preferred?: ReadonlySet<string>;
  font?: LabelFont;
}

/** Space between a node and its label, as sigma draws it (its default label margin). */
const LABEL_MARGIN = 5;
/** Height a label takes beyond its font size. */
const LABEL_LEADING = 4;
/** Room kept between labels so neighbouring names stay legible. */
const LABEL_GAP = 4;

/**
 * Picks the nodes whose label to draw: any kept ones, then preferred ones, then the more important
 * tier first, then the larger node. A label is left out when it would overlap
 * one already chosen, an obstacle or any drawn node, labelled or not, since a
 * name over a disc is unreadable.
 */
export function chooseNodeLabels(
  nodes: readonly LabelledNode[],
  {
    minRadius,
    viewport,
    obstacles = [],
    kept = new Set(),
    preferred = new Set(),
    font = STANDARD_FONT,
  }: NodeLabelOptions,
): Set<string> {
  const keptNodes = nodes.filter((node) => kept.has(node.id));
  // Only what is on screen is sorted and compared: zoomed in, that is a few of
  // thousands of nodes, and this runs on every frame.
  const candidates = nodes
    .filter((node) => (node.radius >= minRadius || preferred.has(node.id)) && !kept.has(node.id))
    .map((node) => ({ id: node.id, node, box: labelBox(node, font) }))
    .filter(({ box }) => isOnScreen(box, viewport))
    .sort(
      ({ node: left }, { node: right }) =>
        left.tier - right.tier || right.radius - left.radius || left.id.localeCompare(right.id),
    );
  const reach = boundsOf(candidates.map(({ box }) => box));
  const discs = nodes.map(discBox).filter((disc) => touches(disc, reach, LABEL_GAP));
  const taken = [...obstacles, ...keptNodes.map((node) => labelBox(node, font))];
  const isPreferred = ({ id }: { id: string }) => preferred.has(id);
  const first = candidates.filter(isPreferred);
  const placed = placeLabels(first, { gap: LABEL_GAP, obstacles: taken });
  const firstBoxes = first.filter(({ id }) => placed.has(id)).map(({ box }) => box);
  const rest = placeLabels(
    candidates.filter((candidate) => !isPreferred(candidate)),
    { gap: LABEL_GAP, obstacles: [...taken, ...discs, ...firstBoxes] },
  );
  for (const id of rest) placed.add(id);
  for (const node of keptNodes) placed.add(node.id);
  return placed;
}

/** The screen box a node's disc covers. */
export function discBox(node: Pick<LabelledNode, 'x' | 'y' | 'radius'>): Box {
  return {
    left: node.x - node.radius,
    top: node.y - node.radius,
    right: node.x + node.radius,
    bottom: node.y + node.radius,
  };
}

/** Where sigma draws a node's label: to its right, centred vertically. */
export function labelBox(
  node: Pick<LabelledNode, 'label' | 'x' | 'y' | 'radius'>,
  font: LabelFont,
): Box {
  const halfHeight = (font.size + LABEL_LEADING) / 2;
  const left = node.x + node.radius + LABEL_MARGIN;
  return {
    left,
    top: node.y - halfHeight,
    right: left + textWidth(node.label, `${font.size}px ${font.family}`),
    bottom: node.y + halfHeight,
  };
}

/** The smallest box holding all of `boxes`; an empty one that nothing touches when there are none. */
function boundsOf(boxes: readonly Box[]): Box {
  const bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const box of boxes) {
    bounds.left = Math.min(bounds.left, box.left);
    bounds.top = Math.min(bounds.top, box.top);
    bounds.right = Math.max(bounds.right, box.right);
    bounds.bottom = Math.max(bounds.bottom, box.bottom);
  }
  return bounds;
}

/** Whether two boxes are at most `gap` pixels apart. */
function touches(first: Box, second: Box, gap: number): boolean {
  return (
    first.left <= second.right + gap &&
    first.right >= second.left - gap &&
    first.top <= second.bottom + gap &&
    first.bottom >= second.top - gap
  );
}

function isOnScreen(box: Box, viewport: { width: number; height: number }): boolean {
  return box.right > 0 && box.left < viewport.width && box.bottom > 0 && box.top < viewport.height;
}
