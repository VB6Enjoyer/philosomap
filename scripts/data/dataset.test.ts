import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileGraph } from '../../src/data/compile.ts';
import { checkIntegrity } from '../../src/data/integrity.ts';
import { overlappingPairs } from '../../src/data/layout.ts';
import { tierShownAtZoom } from '../../src/data/nodeSize.ts';
import type { Graph } from '../../src/data/schema.ts';
import { eraColor } from '../../src/map/theme.ts';
import { loadDataset } from './load.ts';

const REPO_DATA_DIR = path.resolve(import.meta.dirname, '../../data');
/** The narrowest phones in common use; the map opens with all of it fitted across one. */
const SMALL_PHONE_WIDTH_PX = 320;

let compiled: Promise<Graph> | undefined;
/** The repository's compiled graph, laid out once for the tests that need it: layout is slow. */
function repositoryGraph(): Promise<Graph> {
  compiled ??= loadDataset(REPO_DATA_DIR).then(({ dataset }) => compileGraph(dataset));
  return compiled;
}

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
    const graph = await repositoryGraph();

    expect(overlappingPairs(graph.positions, graph.thinkers, graph.layoutScale)).toEqual([]);
  }, 60_000);

  // Canonical thinkers are drawn at every zoom, but kept clear only out to the zoom
  // spacing tier 1 (src/data/nodeSize.ts); a phone must open no further out.
  it('keeps canonical thinkers clear on a small phone, which opens with the whole map in view', async () => {
    const graph = await repositoryGraph();
    const xs = graph.thinkers.map(({ id }) => graph.positions[id]!.x);
    const mapWidthPx = (Math.max(...xs) - Math.min(...xs)) * graph.layoutScale;

    expect(mapWidthPx / SMALL_PHONE_WIDTH_PX).toBeLessThanOrEqual(tierShownAtZoom(1));
  }, 60_000);

  it('gives every era a colour of its own', async () => {
    const { dataset } = await loadDataset(REPO_DATA_DIR);
    const colors = dataset.eras.map((_era, index) => eraColor(index));

    expect(new Set(colors).size).toBe(dataset.eras.length);
  });
});
