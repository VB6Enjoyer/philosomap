/** Draws the picture of an entry's connections that connectionsLayout.ts lays out. */
import type { GraphIndex } from '../data/graphIndex.ts';
import type { Details } from '../data/schema.ts';
import { formatLifespan } from '../format/dates.ts';
import type { MapLook } from '../map/look.ts';
import { SMALL_IMAGES_FOLDER } from '../map/portrait.ts';
import { textWidth } from '../map/textWidth.ts';
import { CONFIDENCE_LEGEND, CONFIDENCE_STYLES } from '../map/theme.ts';
import type { NamedEntry } from '../namedEntry.ts';
import { siteOrigin } from '../siteOrigin.ts';
import { textPagePath } from '../textPages.ts';
import {
  drawPng,
  drawShape,
  drawText,
  layoutFoot,
  loadImages,
  pageColors,
  PICTURE_MARGIN,
  type PageColors,
} from './canvas.ts';
import {
  HEADING_PADDING,
  HEADING_SIZE,
  layoutConnections,
  NAME_LINE_HEIGHT,
  NAME_MARGIN,
  NAME_SIZE,
  type ConnectionsLayout,
  type PictureNode,
} from './connectionsLayout.ts';
import { creditText } from './credits.ts';
import { connectionGroups, pictureNode, type PictureLook } from './groups.ts';
import { wrapText } from './text.ts';

const CENTRE_RADIUS = 64;
/** A plain square says little, so a concept's or school's is only a mark over the name. */
const CENTRE_SQUARE_RADIUS = 18;
const TITLE_SIZE = 26;
const TITLE_LINE_HEIGHT = 30;
const TITLE_MAX_WIDTH = 320;
const DATES_SIZE = 15;
const DATES_HEIGHT = 22;
/** Pixels kept clear round what is drawn in the middle. */
const CENTRE_MARGIN = 24;
const CORNER_RADIUS = 16;
const RING_WIDTH = 3;
const LINE_WIDTH = 1.5;
/** Lines fade as they grow in number, so that names stay readable over hundreds of them. */
const LINE_OPACITIES = [
  { upTo: 40, opacity: 0.8 },
  { upTo: 150, opacity: 0.5 },
  { upTo: Infinity, opacity: 0.3 },
] as const;

/** Wide enough for the credits to be readable under an entry with few connections. */
const MIN_WIDTH = 720;

/** @returns a PNG of the entry with all its connections round it. */
export async function drawConnections(
  index: GraphIndex,
  details: Details | null,
  entry: NamedEntry,
  look: MapLook,
): Promise<Blob> {
  const pictureLook = { palette: look.palette, portraits: look.portraits, details };
  const groups = connectionGroups(index, entry, pictureLook);
  const centre = centreOf(index, entry, centreNode(index, entry, pictureLook), look);
  const layout = layoutConnections(groups, centre, look.label.family);

  const nodes = [centre.node, ...layout.links.map(({ node }) => node)];
  const images = await loadImages(
    new Map(nodes.flatMap((node) => (node.image ? [[node.image, node]] : []))),
  );
  const portraits = [...new Set(nodes)].flatMap(({ id, name, image }) => {
    const portrait = image?.startsWith('data:') ? undefined : details?.thinkers[id]?.portrait;
    return portrait ? [{ name, portrait }] : [];
  });

  const { bounds } = layout;
  const width = Math.max(bounds.right - bounds.left + 2 * PICTURE_MARGIN, MIN_WIDTH);
  const mapHeight = bounds.bottom - bounds.top + 2 * PICTURE_MARGIN;
  const colors = pageColors();
  const foot = layoutFoot(
    {
      title: `${entry.name}: connections on Philosomap (${layout.links.length})`,
      address: siteOrigin() + textPagePath(entry),
      legend: CONFIDENCE_LEGEND.map(({ label, dash, gap }) => ({
        label,
        color: colors.muted,
        dash: [dash, gap],
      })),
      credits: creditText(portraits),
    },
    width,
    colors,
    textWidth,
  );
  return drawPng({ width, height: mapHeight + foot.height }, colors.background, (context) => {
    context.save();
    context.translate(width / 2 - (bounds.left + bounds.right) / 2, PICTURE_MARGIN - bounds.top);
    paintConnections(context, layout, centre, { images, colors, look });
    context.restore();
    foot.draw(context, mapHeight);
  });
}

/** The entry itself, with its portrait in full size, since it is drawn the largest. */
function centreNode(index: GraphIndex, { id }: NamedEntry, look: PictureLook): PictureNode {
  const node = pictureNode(index, id, look);
  return { ...node, image: node.image && node.image.replace(`/${SMALL_IMAGES_FOLDER}/`, '/') };
}

interface Centre {
  node: PictureNode;
  radius: number;
  halfWidth: number;
  halfHeight: number;
  titleLines: string[];
  dates: string;
}

function centreOf(
  index: GraphIndex,
  entry: NamedEntry,
  node: PictureNode,
  { label }: MapLook,
): Centre {
  const thinker = index.thinkers.get(entry.id);
  const dates = thinker ? formatLifespan(thinker) : entry.kind === 'school' ? 'School' : 'Concept';
  const font = `${TITLE_SIZE}px ${label.family}`;
  const titleLines = wrapText(entry.name, TITLE_MAX_WIDTH, font);
  const titleWidth = Math.max(...titleLines.map((line) => textWidth(line, font)));
  const radius = node.shape === 'circle' ? CENTRE_RADIUS : CENTRE_SQUARE_RADIUS;
  const height =
    2 * radius + NAME_MARGIN + titleLines.length * TITLE_LINE_HEIGHT + (dates ? DATES_HEIGHT : 0);
  return {
    node,
    radius,
    titleLines,
    dates: dates ?? '',
    halfWidth: Math.max(radius, titleWidth / 2) + CENTRE_MARGIN,
    halfHeight: height / 2 + CENTRE_MARGIN,
  };
}

function paintConnections(
  context: CanvasRenderingContext2D,
  { links, headings }: ConnectionsLayout,
  centre: Centre,
  {
    images,
    colors,
    look,
  }: { images: ReadonlyMap<string, HTMLImageElement>; colors: PageColors; look: MapLook },
): void {
  const { family } = look.label;
  const imageOf = ({ image }: PictureNode) => (image ? images.get(image) : undefined);
  context.textAlign = 'center';
  context.textBaseline = 'middle';

  context.lineWidth = LINE_WIDTH;
  context.globalAlpha = LINE_OPACITIES.find(({ upTo }) => links.length <= upTo)!.opacity;
  for (const { x, y, color, confidence } of links) {
    const { dash, gap } = CONFIDENCE_STYLES[confidence];
    context.setLineDash([dash, gap]);
    context.strokeStyle = color;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(x, y);
    context.stroke();
  }
  context.setLineDash([]);
  context.globalAlpha = 1;

  for (const { x, y, radius, color, node, lines } of links) {
    drawShape(context, { ...node, x, y, radius: radius + RING_WIDTH, color }, undefined);
    drawShape(context, { ...node, x, y, radius }, imageOf(node));
    lines.forEach((line, position) =>
      drawText(context, line, {
        x,
        y: y + radius + NAME_MARGIN + (position + 0.5) * NAME_LINE_HEIGHT,
        font: `${NAME_SIZE}px ${family}`,
        color: look.palette.label,
        rim: colors.background,
      }),
    );
  }

  for (const { text, color, box } of headings) {
    roundedBox(context, box);
    context.fillStyle = colors.background;
    context.fill();
    context.strokeStyle = color;
    context.lineWidth = LINE_WIDTH;
    context.stroke();
    context.font = `600 ${HEADING_SIZE}px ${family}`;
    context.fillStyle = colors.text;
    context.fillText(
      text,
      (box.left + box.right) / 2,
      (box.top + box.bottom) / 2,
      box.right - box.left - HEADING_PADDING,
    );
  }

  paintCentre(context, centre, imageOf(centre.node), { colors, family });
}

function paintCentre(
  context: CanvasRenderingContext2D,
  { node, radius, halfWidth, halfHeight, titleLines, dates }: Centre,
  image: HTMLImageElement | undefined,
  { colors, family }: { colors: PageColors; family: string },
): void {
  roundedBox(context, { left: -halfWidth, top: -halfHeight, right: halfWidth, bottom: halfHeight });
  context.fillStyle = colors.background;
  context.fill();
  context.strokeStyle = colors.gridLine;
  context.lineWidth = LINE_WIDTH;
  context.stroke();
  let top = CENTRE_MARGIN - halfHeight;
  drawShape(context, { ...node, x: 0, y: top + radius, radius }, image);
  top += 2 * radius + NAME_MARGIN;
  const write = (text: string, height: number, font: string, color: string) => {
    drawText(context, text, { x: 0, y: top + height / 2, font, color, rim: colors.background });
    top += height;
  };
  for (const line of titleLines) {
    write(line, TITLE_LINE_HEIGHT, `${TITLE_SIZE}px ${family}`, colors.text);
  }
  if (dates) write(dates, DATES_HEIGHT, `${DATES_SIZE}px ${family}`, colors.muted);
}

function roundedBox(
  context: CanvasRenderingContext2D,
  { left, top, right, bottom }: { left: number; top: number; right: number; bottom: number },
): void {
  const height = bottom - top;
  context.beginPath();
  context.roundRect(left, top, right - left, height, Math.min(CORNER_RADIUS, height / 2));
}
