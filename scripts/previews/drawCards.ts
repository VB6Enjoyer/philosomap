/**
 * Draws preview cards into files, sharing them out among as many threads as the
 * machine runs at once: drawing thousands takes most of a build.
 */
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { PreviewCard } from './card.ts';

/** A card and the file its image goes to. */
export interface CardFile {
  file: string;
  card: PreviewCard;
}

const WORKER_FILE = new URL('./drawCards.worker.ts', import.meta.url);

/** Draws every card. Rejects if any of them fails. */
export async function drawCards(cards: readonly CardFile[]): Promise<void> {
  const threads = Math.min(availableParallelism(), cards.length);
  await Promise.all(
    Array.from({ length: threads }, (_, thread) =>
      drawInThread(cards.filter((_card, index) => index % threads === thread)),
    ),
  );
}

function drawInThread(cards: readonly CardFile[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_FILE, { workerData: cards });
    worker.on('error', reject);
    worker.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`A thread drawing preview images stopped with code ${code}`));
    });
  });
}
