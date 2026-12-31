import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { compileDetails, compileGraph } from '../../src/data/compile.ts';
import { checkIntegrity } from '../../src/data/integrity.ts';
import { overlappingPairs } from '../../src/data/layout.ts';
import { CONCEPT_TIER, tierShownAtZoom } from '../../src/data/nodeSize.ts';
import type { Graph } from '../../src/data/schema.ts';
import { eraColor } from '../../src/map/theme.ts';
import { compileQuotations } from '../../src/quotations/compile.ts';
import { loadDataset } from './load.ts';
import { loadQuotedWorks } from './loadQuotations.ts';

const REPO_DATA_DIR = path.resolve(import.meta.dirname, '../../data');
const REPO_QUOTATIONS_DIR = path.resolve(import.meta.dirname, '../../quotations');
/** The narrowest phones in common use; the map opens with all of it fitted across one. */
const SMALL_PHONE_WIDTH_PX = 320;
/** Reading thousands of YAML files takes seconds, and longer on a busy machine. */
const LOAD_TIMEOUT_MS = 60_000;

let loaded: Awaited<ReturnType<typeof loadDataset>>;

let compiled: Graph | undefined;
/** The repository's compiled graph, laid out once for the tests that need it: layout is slow. */
function repositoryGraph(): Graph {
  compiled ??= compileGraph(loaded.dataset);
  return compiled;
}

describe('the repository dataset', () => {
  beforeAll(async () => {
    loaded = await loadDataset(REPO_DATA_DIR);
  }, LOAD_TIMEOUT_MS);

  it('has no invalid files', () => {
    expect(loaded.problems).toEqual([]);
  });

  it('has no integrity errors or warnings', () => {
    expect(checkIntegrity(loaded.dataset)).toEqual([]);
  });

  it('has a citation of the same place for every quoted passage', async () => {
    const { works, problems } = await loadQuotedWorks(REPO_QUOTATIONS_DIR);
    const { edges } = compileDetails(loaded.dataset);

    expect(problems).toEqual([]);
    expect(compileQuotations(works, edges).problems).toEqual([]);
  });

  // The layout can only keep its promise while the thinkers drawn at each zoom fit
  // on the screen; past that, nodes overlap. Fewer major tiers, or larger
  // thresholds in src/data/nodeSize.ts, make room again.
  it('lays out every thinker and concept clear of the others at the zoom where both are drawn', () => {
    const graph = repositoryGraph();
    const concepts = graph.concepts.map(({ id }) => ({ id, tier: CONCEPT_TIER }));
    const nodes = [...graph.thinkers, ...concepts];

    expect(overlappingPairs(graph.positions, nodes, graph.layoutScale)).toEqual([]);
  }, 60_000);

  // Canonical thinkers are drawn at every zoom, but kept clear only out to the zoom
  // spacing tier 1 (src/data/nodeSize.ts); a phone must open no further out.
  it('keeps canonical thinkers clear on a small phone, which opens with the whole map in view', () => {
    const graph = repositoryGraph();
    const xs = graph.thinkers.map(({ id }) => graph.positions[id]!.x);
    const mapWidthPx = (Math.max(...xs) - Math.min(...xs)) * graph.layoutScale;

    expect(mapWidthPx / SMALL_PHONE_WIDTH_PX).toBeLessThanOrEqual(tierShownAtZoom(1));
  }, 60_000);

  it('gives every era a colour of its own', () => {
    const { dataset } = loaded;
    const colors = dataset.eras.map((_era, index) => eraColor(index));

    expect(new Set(colors).size).toBe(dataset.eras.length);
  });
});
