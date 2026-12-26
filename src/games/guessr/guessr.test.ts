import { describe, expect, it } from 'vitest';
import { compileGraph } from '../../data/compile.ts';
import { indexGraph } from '../../data/graphIndex.ts';
import type { Thinker } from '../../data/schema.ts';
import { makeDataset, makeThinker } from '../../data/testing/factories.ts';
import { seededRandom } from '../random.ts';
import { resultText } from '../result.ts';
import {
  MAX_POINTS,
  ROUNDS,
  distanceKm,
  formatCoordinates,
  formatKm,
  guessPoints,
  pickBirthplaces,
} from './guessr.ts';
import { guessrResult } from './guessrResult.ts';

const PARIS = { lat: 48.86, lon: 2.35 };
const LONDON = { lat: 51.51, lon: -0.13 };
const SYDNEY = { lat: -33.87, lon: 151.21 };
const IMAGE = makeImage();
const worldOf = (thinkers: Thinker[]) => indexGraph(compileGraph(makeDataset({ thinkers })));
const bornAt = (id: string, lat: number, overrides: Partial<Thinker> = {}) =>
  makeThinker(id, {
    image: IMAGE,
    origin: { place: 'Paris', modern_country: 'France', coordinates: { lat, lon: 0 } },
    ...overrides,
  });

function makeImage(): NonNullable<Thinker['image']> {
  return {
    file: 'x.jpg',
    source: 'https://commons.wikimedia.org/wiki/File:X.jpg',
    license: 'public-domain',
    credit: 'Unknown',
  };
}

describe('pickBirthplaces', () => {
  const pickedIds = (thinkers: Thinker[]) =>
    pickBirthplaces(worldOf(thinkers), seededRandom('x')).map(({ thinkerId }) => thinkerId);

  it('asks about ten thinkers, each once', () => {
    const ids = pickedIds(Array.from({ length: 20 }, (_, lat) => bornAt(`t${lat}`, lat)));
    expect(new Set(ids).size).toBe(ROUNDS);
  });

  it('leaves out bands and those without a face or a known spot', () => {
    const thinkers = [
      bornAt('asked', 1),
      bornAt('band', 2, { kind: 'band' }),
      bornAt('faceless', 3, { image: undefined }),
      bornAt('spotless', 4, { origin: { place: 'Paris' } }),
    ];
    expect(pickedIds(thinkers)).toEqual(['asked']);
  });

  it('never asks about the same spot twice', () => {
    expect(pickedIds([bornAt('one', 5), bornAt('two', 5)])).toHaveLength(1);
  });
});

describe('distanceKm', () => {
  it('measures along the globe', () => {
    expect(distanceKm(PARIS, LONDON)).toBeCloseTo(344, -1);
    expect(distanceKm(PARIS, SYDNEY) / 100).toBeCloseTo(169.6, 0);
  });

  it('goes the short way across the date line', () => {
    expect(distanceKm({ lat: 0, lon: 179 }, { lat: 0, lon: -179 })).toBeCloseTo(222, 0);
  });
});

describe('guessPoints', () => {
  const birthplace = { thinkerId: 'x', coordinates: PARIS, place: 'Paris' };

  it('gives every point for a pin at the birthplace or next to it', () => {
    expect(guessPoints(birthplace, PARIS)).toBe(MAX_POINTS);
    expect(guessPoints(birthplace, { lat: 49.5, lon: 2.35 })).toBe(MAX_POINTS);
  });

  it('gives fewer the farther the pin is, down to none', () => {
    const points = [LONDON, { lat: 40, lon: -74 }, SYDNEY].map((pin) =>
      guessPoints(birthplace, pin),
    );
    expect(points).toEqual(points.toSorted((left, right) => right - left));
    expect(points.at(-1)).toBe(0);
  });
});

describe('formatting', () => {
  it('writes distances and coordinates out', () => {
    expect(formatKm(1234.4)).toBe('1,234 km');
    expect(formatCoordinates(SYDNEY)).toBe('34° south, 151° east');
  });
});

describe('guessrResult', () => {
  it('shares how near each pin was, and the birthplaces only with the answers', () => {
    const world = worldOf([bornAt('kant', 48.86, { name: 'Kant' })]);
    const birthplace = {
      ...{ thinkerId: 'kant', coordinates: PARIS },
      ...{ place: 'Paris', country: 'France' },
    };
    const result = guessrResult(
      world,
      [birthplace, birthplace, birthplace],
      [PARIS, LONDON, SYDNEY],
    );
    const challenge = { game: 'guessr', difficulty: 'easy', seed: 'abcdef' } as const;
    const text = (hasAnswers: boolean) =>
      resultText(challenge, result, 'https://x.org', { hasAnswers });
    expect(text(false)).toContain('Birthplaces: 🟩🟨🟥');
    expect(text(false)).not.toContain('Paris');
    expect(text(true)).toContain('1. Kant: Paris, today’s France, 0 km off');
  });
});
