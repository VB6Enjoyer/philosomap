import { describe, expect, it } from 'vitest';
import { borderLines, landRings } from './land.ts';

function featureCollection(...geometries: unknown[]) {
  return {
    type: 'FeatureCollection',
    features: geometries.map((geometry) => ({ type: 'Feature', properties: {}, geometry })),
  };
}

const SQUARE = [
  [10.04, 40.01],
  [11.06, 40.02],
  [11.07, 41.04],
  [10.04, 40.01],
];

describe('landRings', () => {
  it('flattens each ring to longitude, latitude pairs rounded to a tenth of a degree', () => {
    const land = featureCollection({ type: 'Polygon', coordinates: [SQUARE] });

    expect(landRings(land)).toEqual([[10, 40, 11.1, 40, 11.1, 41, 10, 40]]);
  });

  it('reads every polygon of a multipolygon', () => {
    const land = featureCollection({ type: 'MultiPolygon', coordinates: [[SQUARE], [SQUARE]] });

    expect(landRings(land)).toHaveLength(2);
  });

  it('drops points that rounding made repeat the one before', () => {
    const ring = [
      [10.01, 40.01],
      [10.02, 40.02],
      [11, 41],
      [10.01, 40.01],
    ];

    expect(landRings(featureCollection({ type: 'Polygon', coordinates: [ring] }))).toEqual([
      [10, 40, 11, 41, 10, 40],
    ]);
  });

  it('leaves out Antarctica, where no thinker was born', () => {
    const antarctic = SQUARE.map(([lon, lat]) => [lon!, lat! - 120]);

    expect(landRings(featureCollection({ type: 'Polygon', coordinates: [antarctic] }))).toEqual([]);
  });

  it('rejects anything but a collection of polygons', () => {
    expect(() => landRings({ type: 'Point', coordinates: [0, 0] })).toThrow();
  });
});

describe('borderLines', () => {
  it('reads single and multiple lines alike, rounded to a tenth of a degree', () => {
    const line = SQUARE.slice(0, 2);
    const borders = featureCollection(
      { type: 'LineString', coordinates: line },
      { type: 'MultiLineString', coordinates: [line, line] },
    );

    expect(borderLines(borders)).toEqual(Array(3).fill([10, 40, 11.1, 40]));
  });

  it('rejects anything but a collection of lines', () => {
    const polygons = featureCollection({ type: 'Polygon', coordinates: [SQUARE] });

    expect(() => borderLines(polygons)).toThrow();
  });
});
