import { describe, expect, it } from 'vitest';
import { findMissingMetadata } from './missing.ts';
import { makeThinker } from './testing/factories.ts';

const COMPLETE = {
  wikidata: 'Q868',
  image: {
    file: 'aristotle.webp',
    source: 'https://commons.wikimedia.org/wiki/File:Aristotle.jpg',
    license: 'public-domain' as const,
    credit: 'Roman copy',
  },
  native_name: 'Ἀριστοτέλης',
  origin: { place: 'Stagira', coordinates: { lat: 40.53, lon: 23.75 } },
  born: { year: -384 },
  key_ideas: [{ title: 'Hylomorphism', text: 'Matter and form.' }],
  works: [{ title: 'Metaphysics' }],
};

describe('findMissingMetadata', () => {
  it('leaves out thinkers with every optional field filled in', () => {
    expect(findMissingMetadata([makeThinker('aristotle', COMPLETE)])).toEqual([]);
  });

  it('lists each missing field of a thinker', () => {
    const thinker = makeThinker('melissus', { ...COMPLETE, wikidata: undefined, key_ideas: [] });

    expect(findMissingMetadata([thinker])).toEqual([
      { id: 'melissus', name: 'melissus', missing: ['wikidata', 'key_ideas'] },
    ]);
  });

  it('reports coordinates as missing when the origin has none', () => {
    const thinker = makeThinker('aristotle', { ...COMPLETE, origin: { place: 'Stagira' } });

    expect(findMissingMetadata([thinker])).toEqual([
      { id: 'aristotle', name: 'aristotle', missing: ['coordinates'] },
    ]);
  });

  it('reports only the origin as missing when there is none, not its coordinates too', () => {
    const thinker = makeThinker('aristotle', { ...COMPLETE, origin: undefined });

    expect(findMissingMetadata([thinker])).toEqual([
      { id: 'aristotle', name: 'aristotle', missing: ['origin'] },
    ]);
  });

  it('counts a floruit alone as having dates', () => {
    const thinker = makeThinker('euclid', {
      ...COMPLETE,
      born: undefined,
      floruit: { year: -300 },
    });

    expect(findMissingMetadata([thinker])).toEqual([]);
  });

  it('reports dates as missing when there is no birth, death or floruit', () => {
    const thinker = makeThinker('leucippus', { ...COMPLETE, born: undefined });

    expect(findMissingMetadata([thinker])[0]?.missing).toEqual(['dates']);
  });

  it('sorts thinkers by ID', () => {
    const thinkers = [makeThinker('zeno'), makeThinker('anaxagoras')];

    expect(findMissingMetadata(thinkers).map((entry) => entry.id)).toEqual(['anaxagoras', 'zeno']);
  });
});
