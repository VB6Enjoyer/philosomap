/** Which thinkers' names the map draws, so that no two names overlap. */
import { placeLabels, type Box } from './labelPlacement.ts';
import { textWidth } from './textWidth.ts';
import { NODE_LABEL_FONT, NODE_LABEL_SIZE } from './theme.ts';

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
}

/** Space between a node and its label, as sigma draws it (its default label margin). */
const LABEL_MARGIN = 5;
/** Height a label takes, a little more than its font size. */
const LABEL_HEIGHT = NODE_LABEL_SIZE + 4;
/** Room kept between labels so neighbouring names stay legible. */
const LABEL_GAP = 4;

/**
 * Picks the nodes whose label to draw: any kept ones, then the more important
 * tier first, then the larger node. A label is left out when it would overlap
 * one already chosen, an obstacle or any drawn node, labelled or not, since a
 * name over a disc is unreadable.
 */
export function chooseNodeLabels(
  nodes: readonly LabelledNode[],
  { minRadius, viewport, obstacles = [], kept = new Set() }: NodeLabelOptions,
): Set<string> {
  const keptNodes = nodes.filter((node) => kept.has(node.id));
  const candidates = nodes
    .filter((node) => node.radius >= minRadius && !kept.has(node.id))
    .sort(
      (left, right) =>
        left.tier - right.tier || right.radius - left.radius || left.id.localeCompare(right.id),
    )
    .map((node) => ({ id: node.id, box: labelBox(node) }))
    .filter(({ box }) => isOnScreen(box, viewport));
  const placed = placeLabels(candidates, {
    gap: LABEL_GAP,
    obstacles: [...obstacles, ...nodes.map(discBox), ...keptNodes.map(labelBox)],
  });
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
export function labelBox(node: Pick<LabelledNode, 'label' | 'x' | 'y' | 'radius'>): Box {
  const left = node.x + node.radius + LABEL_MARGIN;
  return {
    left,
    top: node.y - LABEL_HEIGHT / 2,
    right: left + textWidth(node.label, NODE_LABEL_FONT),
    bottom: node.y + LABEL_HEIGHT / 2,
  };
}

function isOnScreen(box: Box, viewport: { width: number; height: number }): boolean {
  return box.right > 0 && box.left < viewport.width && box.bottom > 0 && box.top < viewport.height;
}
