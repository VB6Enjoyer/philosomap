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

/** A card that could not be drawn, whose file was not written. */
export interface CardFailure {
  file: string;
  message: string;
}

const WORKER_FILE = new URL('./drawCards.worker.ts', import.meta.url);

/**
 * Draws every card.
 *
 * @returns the cards that could not be drawn. Rejects when a file cannot be written.
 */
export async function drawCards(cards: readonly CardFile[]): Promise<CardFailure[]> {
  const threads = Math.min(availableParallelism(), cards.length);
  const failures = await Promise.all(
    Array.from({ length: threads }, (_, thread) =>
      drawInThread(cards.filter((_card, index) => index % threads === thread)),
    ),
  );
  return failures.flat();
}

function drawInThread(cards: readonly CardFile[]): Promise<CardFailure[]> {
  return new Promise((resolve, reject) => {
    const failures: CardFailure[] = [];
    const worker = new Worker(WORKER_FILE, { workerData: cards });
    worker.on('message', (failure: CardFailure) => failures.push(failure));
    worker.on('error', reject);
    worker.on('exit', (code) => {
      if (code === 0) resolve(failures);
      else reject(new Error(`A thread drawing preview images stopped with code ${code}`));
    });
  });
}
