import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileGraph } from '../../src/data/compile.ts';
import { checkIntegrity } from '../../src/data/integrity.ts';
import { overlappingPairs } from '../../src/data/layout.ts';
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

  // The layout can only keep its promise while the thinkers drawn at each zoom fit
  // on the screen; past that, nodes overlap. Fewer major tiers, or larger
  // thresholds in src/data/nodeSize.ts, make room again.
  it('lays out every thinker clear of the others at the zoom where both are drawn', async () => {
    const { dataset } = await loadDataset(REPO_DATA_DIR);
    const graph = compileGraph(dataset);

    expect(overlappingPairs(graph.positions, graph.thinkers, graph.layoutScale)).toEqual([]);
  }, 60_000);

  it('gives every era a colour of its own', async () => {
    const { dataset } = await loadDataset(REPO_DATA_DIR);
    const colors = dataset.eras.map((_era, index) => eraColor(index));

    expect(new Set(colors).size).toBe(dataset.eras.length);
  });
});
