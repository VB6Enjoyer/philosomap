import { describe, expect, it, vi } from 'vitest';
import type { GraphEdge } from '../data/schema.ts';
import { nodeSize } from '../data/nodeSize.ts';
import { onlyFavorites, withProminentFavorites } from './onMap.ts';

// The page's own store reads the browser's storage when it loads.
vi.stubGlobal('window', { addEventListener: () => {}, localStorage: { getItem: () => null } });
const { entryId } = await import('./pageFavorites.ts');

function edge(source: string, target: string): GraphEdge {
  return { id: `${source}-${target}`, source, target } as GraphEdge;
}

describe('onlyFavorites', () => {
  it('keeps the favorites among those shown and the relations between them', () => {
    const visible = {
      thinkers: new Set(['plato', 'socrates', 'aristotle']),
      edges: [edge('plato', 'socrates'), edge('aristotle', 'plato')],
    };
    const kept = onlyFavorites(visible, new Set(['plato', 'socrates', 'kant']));
    expect([...kept.thinkers]).toEqual(['plato', 'socrates']);
    expect(kept.edges.map(({ id }) => id)).toEqual(['plato-socrates']);
  });
});

describe('withProminentFavorites', () => {
  const [plato, bion] = [
    { id: 'plato', tier: 1 },
    { id: 'bion', tier: 4 },
  ];

  it('draws a minor favorite like a major thinker, and a canonical one as ever', () => {
    expect(withProminentFavorites(null, [plato, bion])).toEqual({
      plato: nodeSize(1),
      bion: nodeSize(2),
    });
  });

  it('keeps sizes by influence that are larger, and those of the others', () => {
    expect(withProminentFavorites({ bion: 28, crates: 9 }, [bion])).toEqual({
      bion: 28,
      crates: 9,
    });
  });

  it('changes nothing without favorites', () => {
    expect(withProminentFavorites(null, [])).toBeNull();
  });
});

describe('entryId', () => {
  it('reads the ID from an entry or the address of its page', () => {
    expect(entryId('thinker/plato')).toBe('plato');
    expect(entryId('/schools/stoic/')).toBe('stoic');
  });

  it('finds none in other addresses', () => {
    expect(entryId('/thinkers/')).toBeUndefined();
    expect(entryId(undefined)).toBeUndefined();
  });
});
