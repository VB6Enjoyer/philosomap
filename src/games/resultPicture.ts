/** Draws a game's result as a picture, to post or to send. */
import type { GraphIndex } from '../data/graphIndex.ts';
import type { Details } from '../data/schema.ts';
import { currentDisplay } from '../display/current.ts';
import { mapLook, type MapLook } from '../map/look.ts';
import { portraitUrl } from '../map/portrait.ts';
import { textWidth } from '../map/textWidth.ts';
import {
  FOOT_FONT,
  PICTURE_MARGIN,
  drawImage,
  drawShape,
  layoutFoot,
  loadImages,
  pageColors,
  type PageColors,
} from '../picture/canvas.ts';
import { creditText } from '../picture/credits.ts';
import { wrapText } from '../picture/text.ts';
import { siteOrigin } from '../siteOrigin.ts';
import type { Challenge } from './challenge.ts';
import { GAME_INFO, challengeLabel } from './gameInfo.ts';
import {
  challengeAddress,
  noteOf,
  pointsText,
  type GameResult,
  type ResultRow,
  type ResultSection,
} from './result.ts';
import { eraColorOf } from './ThinkerFace.tsx';

const COLUMN_WIDTH = 330;
/** A single column has room for whole questions. */
const SINGLE_COLUMN_WIDTH = 540;
const HEAD_HEIGHT = 130;
const SECTION_HEAD_HEIGHT = 44;
/** Room for two lines of what a section asked for. */
const TOPIC_HEIGHT = 40;
const ROW_HEIGHT = 84;
const FACE_RADIUS = 29;
/** How far the second of two faces stands to the right of the first, which it partly covers. */
const FACE_STEP = 40;
const TEXT_GAP = 16;
const NAME_LINE_HEIGHT = 21;
const NOTE_LINE_HEIGHT = 17;

interface Face {
  name: string;
  color: string;
  image: HTMLImageElement | undefined;
}

interface PlacedRow {
  row: ResultRow;
  faces: Face[];
}

interface Column {
  width: number;
  /** Where its texts start, past the widest row of faces. */
  textLeft: number;
}

/** @throws Error when the browser cannot make the picture. */
export async function drawResult(
  index: GraphIndex,
  details: Details,
  challenge: Challenge,
  result: GameResult,
): Promise<Blob> {
  const look = mapLook(currentDisplay());
  const colors = pageColors();
  const portraits = look.portraits ? creditedPortraits(index, details, result) : [];
  const images = await loadImages(portraits.map(({ url }) => url));
  const shown = portraits.filter(({ url }) => images.has(url));
  const imageOf = (id: string) =>
    images.get(portraits.find((portrait) => portrait.id === id)?.url ?? '');

  const address = challengeAddress(challenge, siteOrigin());
  const columnWidth = result.sections.length === 1 ? SINGLE_COLUMN_WIDTH : COLUMN_WIDTH;
  const columnsWidth = result.sections.length * columnWidth;
  const width = Math.max(columnsWidth, textWidth(address, FOOT_FONT)) + 2 * PICTURE_MARGIN;
  const longest = Math.max(...result.sections.map(({ rows }) => rows.length));
  const topicHeight = result.sections.some(({ topic }) => topic) ? TOPIC_HEIGHT : 0;
  const bodyHeight = HEAD_HEIGHT + SECTION_HEAD_HEIGHT + topicHeight + longest * ROW_HEIGHT;
  const foot = layoutFoot(
    {
      title: 'Play it on Philosomap',
      address,
      legend: [],
      credits: creditText(shown),
    },
    width,
    colors,
  );

  return drawImage({ width, height: bodyHeight + foot.height }, colors.background, (context) => {
    paintHead(context, challenge, result, colors, look);
    result.sections.forEach((section, column) => {
      const rows = section.rows.map((row) => ({
        row,
        faces: row.thinkerIds.flatMap((id) => {
          const thinker = index.thinkers.get(id);
          if (!thinker) return [];
          const color = eraColorOf(index, thinker, look.palette);
          return [{ name: thinker.name, color, image: imageOf(id) }];
        }),
      }));
      context.save();
      context.translate(PICTURE_MARGIN + column * columnWidth, HEAD_HEIGHT);
      paintSection(context, section, rows, columnWidth, colors, look);
      context.restore();
    });
    foot.draw(context, bodyHeight);
  });
}

/** The portraits whose makers the picture can credit, by thinker. */
function creditedPortraits(index: GraphIndex, details: Details, { sections }: GameResult) {
  const ids = new Set(sections.flatMap(({ rows }) => rows.flatMap(({ thinkerIds }) => thinkerIds)));
  return [...ids].flatMap((id) => {
    const thinker = index.thinkers.get(id);
    const portrait = details.thinkers[id]?.portrait;
    if (!thinker || !portrait || !thinker.image) return [];
    return [{ id, name: thinker.name, portrait, url: portraitUrl(thinker, '') }];
  });
}

function paintHead(
  context: CanvasRenderingContext2D,
  challenge: Challenge,
  result: GameResult,
  colors: PageColors,
  { label: { family }, sansFamily }: MapLook,
): void {
  const write = (text: string, y: number, font: string, color: string) => {
    context.font = font;
    context.fillStyle = color;
    context.fillText(text, PICTURE_MARGIN, y);
  };
  context.textBaseline = 'alphabetic';
  write(GAME_INFO[challenge.game].title, 48, `28px ${family}`, colors.text);
  write(challengeLabel(challenge), 72, `15px ${sansFamily}`, colors.muted);
  write(pointsText(result), 108, `600 24px ${sansFamily}`, colors.link);
}

function paintSection(
  context: CanvasRenderingContext2D,
  { heading, topic, isRoute }: ResultSection,
  rows: readonly PlacedRow[],
  width: number,
  colors: PageColors,
  look: MapLook,
): void {
  context.textBaseline = 'middle';
  context.font = `600 15px ${look.sansFamily}`;
  context.fillStyle = colors.text;
  context.fillText(heading, 0, SECTION_HEAD_HEIGHT / 2);
  context.translate(0, SECTION_HEAD_HEIGHT);
  if (topic) {
    const font = `13px ${look.sansFamily}`;
    context.font = font;
    wrapText(topic, width - PICTURE_MARGIN, font).forEach((line, index) =>
      context.fillText(line, 0, index * NOTE_LINE_HEIGHT),
    );
    context.translate(0, TOPIC_HEIGHT);
  }
  if (isRoute) {
    context.beginPath();
    context.moveTo(FACE_RADIUS, ROW_HEIGHT / 2);
    context.lineTo(FACE_RADIUS, (rows.length - 0.5) * ROW_HEIGHT);
    context.strokeStyle = colors.muted;
    context.lineWidth = 2;
    context.stroke();
  }
  const mostFaces = Math.max(1, ...rows.map(({ faces }) => faces.length));
  const textLeft = 2 * FACE_RADIUS + (mostFaces - 1) * FACE_STEP + TEXT_GAP;
  rows.forEach(({ row, faces }, position) => {
    const y = (position + 0.5) * ROW_HEIGHT;
    paintFaces(context, faces, y, colors);
    paintRowText(context, row, y, isRoute, { width, textLeft }, colors, look);
  });
}

function paintFaces(
  context: CanvasRenderingContext2D,
  faces: readonly Face[],
  y: number,
  colors: PageColors,
): void {
  const disc = { y, radius: FACE_RADIUS, shape: 'circle' } as const;
  faces.forEach(({ name, color, image }, position) => {
    const x = FACE_RADIUS + position * FACE_STEP;
    // Neither the line of a route nor the face behind may show through what is see-through.
    drawShape(context, { ...disc, x, radius: FACE_RADIUS + 2, color: colors.background });
    drawShape(context, { ...disc, x, color, name }, image);
  });
  if (faces.length > 0) return;
  drawShape(context, { ...disc, x: FACE_RADIUS, color: colors.land });
  context.save();
  context.font = `${FACE_RADIUS}px sans-serif`;
  context.textAlign = 'center';
  context.fillStyle = colors.muted;
  context.fillText('?', FACE_RADIUS, y);
  context.restore();
}

function paintRowText(
  context: CanvasRenderingContext2D,
  row: ResultRow,
  y: number,
  isRoute: boolean,
  { width, textLeft }: Column,
  colors: PageColors,
  { label: { family }, sansFamily }: MapLook,
): void {
  const room = width - textLeft - PICTURE_MARGIN;
  const nameFont = `17px ${family}`;
  const noteFont = `13px ${sansFamily}`;
  // The disc already says that a hidden thinker is one to find.
  const isHidden = row.isAnswer && row.thinkerIds.length === 0;
  const names = (isHidden ? [] : wrapText(row.name, room, nameFont)).map((text) => ({
    ...{ text, font: nameFont, color: colors.text, height: NAME_LINE_HEIGHT },
  }));
  const notes = wrapText(noteOf(row), room, noteFont).map((text) => ({
    ...{ text, font: noteFont, color: colors.muted, height: NOTE_LINE_HEIGHT },
  }));
  // In a route the note leads from the thinker above to this one.
  const lines = isRoute ? [...notes, ...names] : [...names, ...notes];
  let top = y - lines.reduce((sum, { height }) => sum + height, 0) / 2;
  for (const { text, font, color, height } of lines) {
    context.font = font;
    context.fillStyle = color;
    context.fillText(text, textLeft, top + height / 2);
    top += height;
  }
}
