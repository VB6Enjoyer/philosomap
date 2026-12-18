import { describe, expect, it } from 'vitest';
import { namesPlace, placeCoordinates } from './place.ts';
import { item, makeEntity, statement } from './testing.ts';

const EARTH = 'http://www.wikidata.org/entity/Q2';
const MARS = 'http://www.wikidata.org/entity/Q111';

function coordinate(latitude: number, longitude: number, globe = EARTH) {
  return {
    type: 'globecoordinate',
    value: { latitude, longitude, altitude: null, precision: 0.0001, globe },
  };
}

function place(name: string, claims: Record<string, unknown[]> = {}, aliases: string[] = []) {
  return makeEntity({ id: 'Q1524', name, aliases, claims });
}

describe('placeCoordinates', () => {
  it('reads the coordinates rounded to two decimals, about a kilometre', () => {
    const athens = place('Athens', { P625: [statement(coordinate(37.984166, 23.728055))] });

    expect(placeCoordinates(athens)).toEqual({ lat: 37.98, lon: 23.73 });
  });

  it('prefers the preferred statement', () => {
    const athens = place('Athens', {
      P625: [
        statement(coordinate(38, 23)),
        statement(coordinate(37.98, 23.73), { rank: 'preferred' }),
      ],
    });

    expect(placeCoordinates(athens)).toEqual({ lat: 37.98, lon: 23.73 });
  });

  it('ignores coordinates on another globe', () => {
    const crater = place('Athens', { P625: [statement(coordinate(10, 20, MARS))] });

    expect(placeCoordinates(crater)).toBeUndefined();
  });

  it('is undefined for a place without coordinates', () => {
    expect(placeCoordinates(place('Lu', { P31: [statement(item('Q1250464'))] }))).toBeUndefined();
  });
});

describe('namesPlace', () => {
  it('matches the label, ignoring case and accents', () => {
    expect(namesPlace(place('Königsberg'), 'konigsberg')).toBe(true);
  });

  it('matches an alias', () => {
    expect(namesPlace(place('Kraków', {}, ['Cracow']), 'Cracow')).toBe(true);
  });

  it('matches a label that adds a qualifier after a comma or in brackets', () => {
    expect(namesPlace(place('Stagira (ancient city)'), 'Stagira')).toBe(true);
    expect(namesPlace(place('Elea, Lucania'), 'Elea')).toBe(true);
  });

  it('matches a county or district named after its seat', () => {
    expect(namesPlace(place('Tanghe County'), 'Tanghe')).toBe(true);
    expect(namesPlace(place('Yanshi District'), 'Yanshi')).toBe(true);
  });

  it('matches when the file adds a note after a comma', () => {
    expect(namesPlace(place('Qufu'), 'Qufu, state of Lu')).toBe(true);
  });

  it('rejects a place that only starts with the same letters', () => {
    expect(namesPlace(place('Roman Empire'), 'Rome')).toBe(false);
  });

  it('rejects a different place', () => {
    expect(namesPlace(place('Alopece'), 'Athens')).toBe(false);
  });
});
