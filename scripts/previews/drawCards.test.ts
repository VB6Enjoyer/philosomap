import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PreviewCard } from './card.ts';
import { drawCards } from './drawCards.ts';

const PNG_SIGNATURE = '89504e470d0a1a0a';

const card = (title: string): PreviewCard => ({
  title,
  meta: 'Ancient Greece',
  text: 'A summary.',
  badge: title.slice(0, 1),
  color: '#336699',
});

describe('drawCards', () => {
  let folder: string;
  beforeEach(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'philosomap-cards-'));
  });
  afterEach(() => rm(folder, { recursive: true, force: true }));

  it('writes an image for every card, making the folders they go in', async () => {
    const files = Array.from({ length: 9 }, (_, index) =>
      path.join(folder, `thinkers/${index}.png`),
    );

    await drawCards(files.map((file, index) => ({ file, card: card(`Thinker ${index}`) })));

    const images = await Promise.all(files.map((file) => readFile(file)));
    expect(images.map((image) => image.toString('hex', 0, 8))).toEqual(
      files.map(() => PNG_SIGNATURE),
    );
  });

  it('fails when an image cannot be written', async () => {
    const blocked = path.join(folder, 'not-a-folder');
    await writeFile(blocked, '');

    await expect(
      drawCards([{ file: path.join(blocked, 'plato.png'), card: card('Plato') }]),
    ).rejects.toThrow('not-a-folder');
  });
});
