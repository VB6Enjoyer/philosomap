import { describe, expect, it } from 'vitest';
import { findMissingMetadata } from './missing.ts';
import { makeRelation, makeThinker } from './testing/factories.ts';

const COMPLETE = {
  wikidata: 'Q868',
  image: {
    file: 'aristotle.webp',
    source: 'https://commons.wikimedia.org/wiki/File:Aristotle.jpg',
    license: 'public-domain' as const,
    credit: 'Roman copy',
  },
  native_name: 'Ἀριστοτέλης',
  origin: {
    place: 'Stagira',
    modern_country: 'Greece',
    coordinates: { lat: 40.53, lon: 23.75 },
  },
  born: { year: -384 },
  key_ideas: [{ title: 'Hylomorphism', text: 'Matter and form.' }],
  works: [{ title: 'Metaphysics' }],
  relations: [makeRelation('studied_under', 'plato')],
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
    const thinker = makeThinker('aristotle', {
      ...COMPLETE,
      origin: { place: 'Stagira', modern_country: 'Greece' },
    });

    expect(findMissingMetadata([thinker])).toEqual([
      { id: 'aristotle', name: 'aristotle', missing: ['coordinates'] },
    ]);
  });

  it('reports only the origin as missing when there is none, not its coordinates too', () => {
    const thinker = makeThinker('aristotle', {
      ...COMPLETE,
      origin: undefined,
      country: 'Greece',
    });

    expect(findMissingMetadata([thinker])).toEqual([
      { id: 'aristotle', name: 'aristotle', missing: ['origin'] },
    ]);
  });

  it('reports the country as missing when neither a birthplace nor a nationality gives it', () => {
    const { modern_country: _country, ...origin } = COMPLETE.origin;
    const thinker = makeThinker('aristotle', { ...COMPLETE, origin });

    expect(findMissingMetadata([thinker])).toEqual([
      { id: 'aristotle', name: 'aristotle', missing: ['country'] },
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

  it('reports relations as missing for a thinker tied to no one either way', () => {
    const thinker = makeThinker('richter', { ...COMPLETE, relations: [] });

    expect(findMissingMetadata([thinker])[0]?.missing).toEqual(['relations']);
  });

  it("counts another thinker's relation to them as having relations", () => {
    const plato = makeThinker('plato', { ...COMPLETE, relations: [] });

    expect(findMissingMetadata([plato, makeThinker('aristotle', COMPLETE)])).toEqual([]);
  });

  it('sorts thinkers by ID', () => {
    const thinkers = [makeThinker('zeno'), makeThinker('anaxagoras')];

    expect(findMissingMetadata(thinkers).map((entry) => entry.id)).toEqual(['anaxagoras', 'zeno']);
  });
});
