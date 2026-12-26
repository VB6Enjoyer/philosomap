/** One thread of `drawCards`: draws the cards it is started with, and tells of those it could not. */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';
import { cardSvg, type PreviewCard } from './card.ts';
import type { CardFailure, CardFile } from './drawCards.ts';
import { svgToPng } from './png.ts';

for (const { file, card } of workerData as CardFile[]) {
  const image = draw(file, card);
  if (!image) continue;
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, image);
}

/** A character no image may hold, say, spoils one card and not the rest. */
function draw(file: string, card: PreviewCard): Buffer | undefined {
  try {
    return svgToPng(cardSvg(card));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    parentPort?.postMessage({ file, message } satisfies CardFailure);
    return undefined;
  }
}
