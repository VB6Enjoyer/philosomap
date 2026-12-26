/** One thread of `drawCards`: draws the cards it is started with. */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { workerData } from 'node:worker_threads';
import { cardSvg } from './card.ts';
import type { CardFile } from './drawCards.ts';
import { svgToPng } from './png.ts';

for (const { file, card } of workerData as CardFile[]) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, svgToPng(cardSvg(card)));
}
