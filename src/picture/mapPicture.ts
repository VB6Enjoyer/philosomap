/** Draws a picture of the map from its shapes (src/map/mapScene.ts), with a legend and credits under it. */
import type { Details, Era } from '../data/schema.ts';
import type { MapLook } from '../map/look.ts';
import type { MapScene, SceneEdge, SceneNode } from '../map/mapScene.ts';
import { labelBox } from '../map/nodeLabels.ts';
import {
  LANE_LABEL_OFFSET,
  LANE_LABEL_SIZE,
  PLACE_LABEL_LETTER_SPACING,
  PLACE_LABEL_SIZE,
} from '../map/overlays.ts';
import { eraColorIn } from '../map/palettes.ts';
import { IMAGES_PATH, SMALL_IMAGES_FOLDER } from '../map/portrait.ts';
import { DIMMED_OPACITY, RELATION_STYLES } from '../map/theme.ts';
import {
  drawImage,
  drawShape,
  drawText,
  layoutFoot,
  loadImages,
  pageColors,
  type PageColors,
} from './canvas.ts';
import { creditText } from './credits.ts';

const EDGE_OPACITY = 0.85;
/** Lines fade as they grow in number, or they would cover one another and the nodes would drown in them. */
const EDGE_OPACITIES = [
  { upTo: 2_000, opacity: EDGE_OPACITY },
  { upTo: 8_000, opacity: 0.35 },
  { upTo: Infinity, opacity: 0.14 },
] as const;
const LIT_EDGE_FACTOR = 1.8;
/** Length and width of an arrow's head, as multiples of its line's width. */
const ARROW_LENGTH = 5;
const ARROW_WIDTH = 4;
/** Discs smaller than this radius show no portrait: it could not be made out. */
const MIN_PORTRAIT_RADIUS = 4;
/** The most portraits to download for a picture, about 10 MB; past it, the most canonical have theirs. */
const MAX_PORTRAITS = 1_500;
const YEAR_OPACITY = 0.6;
const YEAR_LABEL_SIZE = 11;
const YEAR_LABEL_MARGIN = 6;
const LAND_LINE_WIDTH = 1;

export interface MapPictureText {
  title: string;
  address: string;
  eras: readonly Era[];
  /** With the credits of portraits; a portrait without one is not shown. */
  details: Details | null;
}

export async function drawMap(
  scene: MapScene,
  look: MapLook,
  { title, address, eras, details }: MapPictureText,
): Promise<Blob> {
  const colors = pageColors();
  const portraitOf = ({ id, x, y, radius, portrait }: SceneNode) => {
    const isInPicture =
      x > -radius && x < scene.width + radius && y > -radius && y < scene.height + radius;
    if (!look.portraits || !portrait || radius < MIN_PORTRAIT_RADIUS || !isInPicture) return null;
    const source = details?.thinkers[id]?.portrait;
    return source ? { url: smallPortraitUrl(portrait.file), source } : null;
  };
  const shown = scene.nodes
    .flatMap((node) => {
      const portrait = portraitOf(node);
      return portrait ? [{ node, ...portrait }] : [];
    })
    .sort((left, right) => left.node.tier - right.node.tier)
    .slice(0, MAX_PORTRAITS);
  const images = await loadImages(shown.map(({ url }) => url));
  const imageOf = (node: SceneNode) => {
    const url = node.portrait && smallPortraitUrl(node.portrait.file);
    return url ? images.get(url) : undefined;
  };

  const foot = layoutFoot(
    {
      title,
      address,
      legend: [
        ...Object.entries(RELATION_STYLES).map(([type, { label }]) => ({
          label,
          color: look.palette.relations[type as keyof typeof RELATION_STYLES],
          sign: 'line' as const,
        })),
        ...eras.map(({ name }, position) => ({
          label: name,
          color: eraColorIn(look.palette, position),
          sign: 'circle' as const,
        })),
        ...(scene.nodes.some(({ shape }) => shape === 'square')
          ? [{ label: 'Concept', color: look.palette.concept, sign: 'square' as const }]
          : []),
      ],
      credits: creditText(shown.map(({ node, source }) => ({ name: node.name, portrait: source }))),
    },
    scene.width,
    colors,
  );
  const size = { width: scene.width, height: scene.height + foot.height + FOOT_GAP };
  return drawImage(size, colors.background, (context) => {
    context.save();
    context.beginPath();
    context.rect(0, 0, scene.width, scene.height);
    context.clip();
    paintBackdrop(context, scene, colors, look);
    paintEdges(context, scene.edges);
    paintMarks(context, scene, colors, look);
    paintNodes(context, scene.nodes, imageOf, colors, look);
    context.restore();
    foot.draw(context, scene.height + FOOT_GAP);
  });
}

const FOOT_GAP = 16;

function smallPortraitUrl(file: string): string {
  return `${IMAGES_PATH}${SMALL_IMAGES_FOLDER}/${file}`;
}

/** The land and the years, behind all else. */
function paintBackdrop(
  context: CanvasRenderingContext2D,
  { height, land, timeline }: MapScene,
  colors: PageColors,
  look: MapLook,
): void {
  if (land) {
    // Transformed as a path, so that its line keeps its width.
    const outline = new Path2D();
    outline.addPath(new Path2D(land.path), new DOMMatrix(land.matrix));
    context.fillStyle = colors.land;
    context.fill(outline);
    context.strokeStyle = colors.landOutline;
    context.lineWidth = LAND_LINE_WIDTH;
    context.stroke(outline);
  }
  context.textBaseline = 'middle';
  if (timeline) {
    const verticalLine = (x: number, color: string, width: number) => {
      context.fillStyle = color;
      context.fillRect(x, 0, width, height);
    };
    for (const { x, label } of timeline.ticks) {
      verticalLine(x, colors.gridLine, 1);
      context.textAlign = 'left';
      context.font = `${YEAR_LABEL_SIZE * look.textScale}px ${look.sansFamily}`;
      context.fillStyle = colors.muted;
      context.fillText(label, x + YEAR_LABEL_MARGIN, height - YEAR_LABEL_SIZE * look.textScale);
    }
    if (timeline.yearX !== null) {
      context.globalAlpha = YEAR_OPACITY;
      verticalLine(timeline.yearX, colors.link, 2);
      context.globalAlpha = 1;
    }
  }
}

/** The names of schools and birthplaces, which are written over the lines but under the nodes. */
function paintMarks(
  context: CanvasRenderingContext2D,
  { timeline, places }: MapScene,
  colors: PageColors,
  look: MapLook,
): void {
  context.save();
  context.textBaseline = 'middle';
  if (timeline) {
    context.textAlign = 'right';
    const font = `italic ${LANE_LABEL_SIZE * look.textScale}px ${look.label.family}`;
    for (const { label, anchor } of timeline.lanes) {
      const x = anchor.x - LANE_LABEL_OFFSET * look.textScale;
      drawText(context, label, {
        x,
        y: anchor.y,
        font,
        color: colors.muted,
        rim: colors.background,
      });
    }
  }
  context.textAlign = 'left';
  context.letterSpacing = `${PLACE_LABEL_LETTER_SPACING * look.textScale}px`;
  const font = `600 ${PLACE_LABEL_SIZE * look.textScale}px ${look.sansFamily}`;
  for (const { name, box } of places) {
    drawText(context, name.toUpperCase(), {
      x: box.left,
      y: (box.top + box.bottom) / 2,
      font,
      color: colors.muted,
      rim: colors.background,
    });
  }
  context.restore();
}

function paintEdges(context: CanvasRenderingContext2D, edges: readonly SceneEdge[]): void {
  const { opacity } = EDGE_OPACITIES.find(({ upTo }) => edges.length <= upTo)!;
  context.save();
  // Those lit up last, over the others.
  for (const edge of [...edges].sort((left, right) => Number(left.isLit) - Number(right.isLit))) {
    context.globalAlpha = edge.isDimmed ? DIMMED_OPACITY : edge.isLit ? EDGE_OPACITY : opacity;
    paintEdge(context, edge);
  }
  context.restore();
}

function paintEdge(
  context: CanvasRenderingContext2D,
  { from, to, toRadius, color, size, head, dashSize, gapSize, bend, isLit }: SceneEdge,
): void {
  const [spanX, spanY] = [to.x - from.x, to.y - from.y];
  // The control point of the curve; on the straight line when it does not bend.
  const control = {
    x: (from.x + to.x) / 2 - spanY * bend,
    y: (from.y + to.y) / 2 + spanX * bend,
  };
  const [endX, endY] = [to.x - control.x, to.y - control.y];
  const endLength = Math.hypot(endX, endY);
  if (endLength === 0) return;
  const [directionX, directionY] = [endX / endLength, endY / endLength];
  const width = isLit ? size * LIT_EDGE_FACTOR : size;
  const tip = { x: to.x - directionX * toRadius, y: to.y - directionY * toRadius };
  const headLength = head === 'arrow' ? ARROW_LENGTH * width : 0;
  const neck = { x: tip.x - directionX * headLength, y: tip.y - directionY * headLength };

  context.strokeStyle = color;
  context.lineWidth = width;
  context.setLineDash([dashSize, gapSize]);
  context.beginPath();
  context.moveTo(from.x, from.y);
  context.quadraticCurveTo(control.x, control.y, neck.x, neck.y);
  context.stroke();
  if (headLength === 0) return;
  const halfWidth = (ARROW_WIDTH * width) / 2;
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(tip.x, tip.y);
  context.lineTo(neck.x - directionY * halfWidth, neck.y + directionX * halfWidth);
  context.lineTo(neck.x + directionY * halfWidth, neck.y - directionX * halfWidth);
  context.fill();
}

function paintNodes(
  context: CanvasRenderingContext2D,
  nodes: readonly SceneNode[],
  imageOf: (node: SceneNode) => HTMLImageElement | undefined,
  colors: PageColors,
  look: MapLook,
): void {
  // The more canonical last, over the others, and those that stand out over all.
  const ordered = [...nodes].sort(
    (left, right) => Number(right.isDimmed) - Number(left.isDimmed) || right.tier - left.tier,
  );
  for (const node of ordered) {
    context.globalAlpha = node.isDimmed ? DIMMED_OPACITY : 1;
    drawShape(context, node, imageOf(node));
  }
  context.globalAlpha = 1;
  context.textAlign = 'left';
  context.textBaseline = 'middle';
  for (const node of ordered) {
    if (!node.isNamed) continue;
    drawText(context, node.label, {
      x: labelBox(node, look.label).left,
      y: node.y,
      font: `${look.label.size}px ${look.label.family}`,
      color: look.palette.label,
      rim: colors.background,
    });
  }
}
