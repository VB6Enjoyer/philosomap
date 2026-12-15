import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../../src/data/integrity.ts';
import { eraColor } from '../../src/map/theme.ts';
import { loadDataset } from './load.ts';

const REPO_DATA_DIR = path.resolve(import.meta.dirname, '../../data');

describe('the repository dataset', () => {
  it('has no invalid files', async () => {
    const { problems } = await loadDataset(REPO_DATA_DIR);

    expect(problems).toEqual([]);
  });

  it('has no integrity errors or warnings', async () => {
    const { dataset } = await loadDataset(REPO_DATA_DIR);

    expect(checkIntegrity(dataset)).toEqual([]);
  });

  it('gives every era a colour of its own', async () => {
    const { dataset } = await loadDataset(REPO_DATA_DIR);
    const colors = dataset.eras.map((_era, index) => eraColor(index));

    expect(new Set(colors).size).toBe(dataset.eras.length);
  });
});
