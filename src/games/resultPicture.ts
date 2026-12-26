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
  pointsText,
  type GameResult,
  type ResultRow,
  type ResultSection,
} from './result.ts';
import { eraColorOf } from './ThinkerFace.tsx';

const COLUMN_WIDTH = 330;
const HEAD_HEIGHT = 130;
const SECTION_HEAD_HEIGHT = 44;
const ROW_HEIGHT = 84;
const FACE_RADIUS = 29;
const TEXT_LEFT = 2 * FACE_RADIUS + 16;
const NAME_LINE_HEIGHT = 21;
const NOTE_LINE_HEIGHT = 17;

interface PlacedRow {
  row: ResultRow;
  color: string;
  image: HTMLImageElement | undefined;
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
  const imageOf = (id: string | null) =>
    images.get(portraits.find((portrait) => portrait.id === id)?.url ?? '');

  const address = challengeAddress(challenge, siteOrigin());
  const columnsWidth = result.sections.length * COLUMN_WIDTH;
  const width = Math.max(columnsWidth, textWidth(address, FOOT_FONT)) + 2 * PICTURE_MARGIN;
  const longest = Math.max(...result.sections.map(({ rows }) => rows.length));
  const bodyHeight = HEAD_HEIGHT + SECTION_HEAD_HEIGHT + longest * ROW_HEIGHT;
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
      const rows = section.rows.map((row) => {
        const thinker = row.thinkerId && index.thinkers.get(row.thinkerId);
        const color = thinker ? eraColorOf(index, thinker, look.palette) : colors.land;
        return { row, color, image: imageOf(row.thinkerId) };
      });
      context.save();
      context.translate(PICTURE_MARGIN + column * COLUMN_WIDTH, HEAD_HEIGHT);
      paintSection(context, section, rows, colors, look);
      context.restore();
    });
    foot.draw(context, bodyHeight);
  });
}

/** The portraits whose makers the picture can credit, by thinker. */
function creditedPortraits(index: GraphIndex, details: Details, { sections }: GameResult) {
  const ids = new Set(sections.flatMap(({ rows }) => rows.map(({ thinkerId }) => thinkerId)));
  return [...ids].flatMap((id) => {
    const thinker = id && index.thinkers.get(id);
    const portrait = id && details.thinkers[id]?.portrait;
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
  { heading, isRoute }: ResultSection,
  rows: readonly PlacedRow[],
  colors: PageColors,
  look: MapLook,
): void {
  context.textBaseline = 'middle';
  context.font = `600 15px ${look.sansFamily}`;
  context.fillStyle = colors.text;
  context.fillText(heading, 0, SECTION_HEAD_HEIGHT / 2);
  context.translate(0, SECTION_HEAD_HEIGHT);
  if (isRoute) {
    context.beginPath();
    context.moveTo(FACE_RADIUS, ROW_HEIGHT / 2);
    context.lineTo(FACE_RADIUS, (rows.length - 0.5) * ROW_HEIGHT);
    context.strokeStyle = colors.muted;
    context.lineWidth = 2;
    context.stroke();
  }
  rows.forEach((placed, position) => {
    const y = (position + 0.5) * ROW_HEIGHT;
    paintFace(context, placed, y, colors);
    paintRowText(context, placed.row, y, isRoute, colors, look);
  });
}

function paintFace(
  context: CanvasRenderingContext2D,
  { row, color, image }: PlacedRow,
  y: number,
  colors: PageColors,
): void {
  const disc = { x: FACE_RADIUS, y, radius: FACE_RADIUS, shape: 'circle' } as const;
  // The line of a route must not show through what is see-through.
  drawShape(context, { ...disc, color: colors.background });
  if (row.thinkerId) {
    drawShape(context, { ...disc, color, name: row.name }, image);
    return;
  }
  drawShape(context, { ...disc, color });
  context.save();
  context.font = `${FACE_RADIUS}px sans-serif`;
  context.textAlign = 'center';
  context.fillStyle = colors.muted;
  context.fillText(row.name, FACE_RADIUS, y);
  context.restore();
}

function paintRowText(
  context: CanvasRenderingContext2D,
  { thinkerId, name, note }: ResultRow,
  y: number,
  isRoute: boolean,
  colors: PageColors,
  { label: { family }, sansFamily }: MapLook,
): void {
  const width = COLUMN_WIDTH - TEXT_LEFT - PICTURE_MARGIN;
  const nameFont = `17px ${family}`;
  const noteFont = `13px ${sansFamily}`;
  const names = (thinkerId ? wrapText(name, width, nameFont) : []).map((text) => ({
    ...{ text, font: nameFont, color: colors.text, height: NAME_LINE_HEIGHT },
  }));
  const notes = wrapText(note, width, noteFont).map((text) => ({
    ...{ text, font: noteFont, color: colors.muted, height: NOTE_LINE_HEIGHT },
  }));
  // In a route the note leads from the thinker above to this one.
  const lines = isRoute ? [...notes, ...names] : [...names, ...notes];
  let top = y - lines.reduce((sum, { height }) => sum + height, 0) / 2;
  for (const { text, font, color, height } of lines) {
    context.font = font;
    context.fillStyle = color;
    context.fillText(text, TEXT_LEFT, top + height / 2);
    top += height;
  }
}
