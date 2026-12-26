import { describe, expect, it } from 'vitest';
import { compileGraph } from '../../src/data/compile.ts';
import type { Relation, Thinker } from '../../src/data/schema.ts';
import {
  makeDataset,
  makeRelation,
  makeSchool,
  makeThinker,
} from '../../src/data/testing/factories.ts';
import {
  ageAtDeath,
  birthplaces,
  centuryOf,
  countriesInfluenced,
  criticisms,
  longestTeachingLine,
  mostAliveYear,
  mutualCritics,
  nations,
  reachAcrossTime,
  relationsBetweenPeople,
  relationsPerPair,
  stepsFrom,
  tally,
  tallyBetweenGroups,
  tallyBothWays,
  tallySide,
  yearsBetween,
} from './stats.ts';

/** A graph of thinkers given only by their relations. */
function graphOf(
  relations: Record<string, Relation[]>,
  details: Record<string, Partial<Thinker>> = {},
) {
  return compileGraph(
    makeDataset({
      schools: [makeSchool('academy')],
      thinkers: Object.entries(relations).map(([id, own]) =>
        makeThinker(id, { relations: own, ...details[id] }),
      ),
    }),
  );
}

describe('tally', () => {
  it('puts the most frequent first, equals in alphabetical order, and skips the unknown', () => {
    expect(tally(['b', 'c', undefined, 'a', 'c'])).toEqual([
      { key: 'c', count: 2 },
      { key: 'a', count: 1 },
      { key: 'b', count: 1 },
    ]);
  });
});

describe('tallySide', () => {
  const { edges } = graphOf({
    socrates: [],
    plato: [makeRelation('studied_under', 'socrates'), makeRelation('debated', 'socrates')],
    xenophon: [makeRelation('studied_under', 'socrates')],
  });

  it('counts the students of each teacher', () => {
    expect(tallySide(edges, 'studied_under', 'target')).toEqual([{ key: 'socrates', count: 2 }]);
  });

  it('counts the teachers of each student', () => {
    expect(tallySide(edges, 'studied_under', 'source')).toEqual([
      { key: 'plato', count: 1 },
      { key: 'xenophon', count: 1 },
    ]);
  });

  it('counts a debate for both who took part', () => {
    expect(tallySide(edges, 'debated', 'source')).toEqual([
      { key: 'plato', count: 1 },
      { key: 'socrates', count: 1 },
    ]);
  });
});

describe('relationsBetweenPeople', () => {
  it('leaves out relations with schools', () => {
    const graph = graphOf({
      plato: [],
      cicero: [makeRelation('critiqued', 'academy'), makeRelation('critiqued', 'plato')],
    });

    expect(relationsBetweenPeople(graph).map(({ target }) => target)).toEqual(['plato']);
  });
});

describe('criticism', () => {
  const { edges } = graphOf({
    marx: [makeRelation('critiqued', 'stirner'), makeRelation('influenced_by', 'stirner')],
    stirner: [makeRelation('critiqued', 'marx'), makeRelation('critiqued', 'hegel')],
    hegel: [],
  });

  it('lists each pair who criticized each other once', () => {
    expect(mutualCritics(edges)).toEqual([['marx', 'stirner']]);
  });

  it('counts those criticized by someone they had influenced', () => {
    expect(tallyBothWays(edges, 'influenced_by', 'critiqued')).toEqual([{ key: 'marx', count: 1 }]);
  });
});

describe('years', () => {
  it('have no year zero between BCE and CE', () => {
    expect(yearsBetween(-1, 1)).toBe(1);
  });

  it('give an age only when both dates are exact', () => {
    const born = { year: 1885 };
    expect(ageAtDeath(makeThinker('zou-rong', { born, died: { year: 1905 } }))).toBe(20);
    expect(
      ageAtDeath(makeThinker('someone', { born, died: { year: 1905, circa: true } })),
    ).toBeUndefined();
  });

  it.each([
    [1900, 19],
    [1901, 20],
    [-1, -1],
    [-101, -2],
  ])('put %i in century %i', (year, century) => {
    expect(centuryOf(year)).toBe(century);
  });
});

describe('reachAcrossTime', () => {
  it('measures from a death to a later birth and leaves out lives that overlap', () => {
    const graph = graphOf(
      {
        plato: [],
        aristotle: [makeRelation('influenced_by', 'plato')],
        whitehead: [makeRelation('influenced_by', 'plato')],
      },
      {
        plato: { died: { year: -348 } },
        aristotle: { born: { year: -384 } },
        whitehead: { born: { year: 1861 } },
      },
    );

    expect(reachAcrossTime(graph, 'influenced_by')).toEqual([
      { from: 'plato', to: 'whitehead', years: 2208 },
    ]);
  });
});

describe('longestTeachingLine', () => {
  it('goes from the first teacher to the last student', () => {
    const { edges } = graphOf({
      socrates: [],
      xenophon: [makeRelation('studied_under', 'socrates')],
      plato: [makeRelation('studied_under', 'socrates')],
      aristotle: [makeRelation('studied_under', 'plato')],
    });

    expect(longestTeachingLine(edges)).toEqual(['socrates', 'plato', 'aristotle']);
  });

  it('ends when two people taught each other', () => {
    const { edges } = graphOf({
      one: [makeRelation('studied_under', 'other')],
      other: [makeRelation('studied_under', 'one')],
    });

    expect(longestTeachingLine(edges)).toHaveLength(2);
  });
});

describe('stepsFrom', () => {
  it('counts the shortest way in either direction and leaves out those out of reach', () => {
    const { edges } = graphOf({
      socrates: [],
      plato: [makeRelation('studied_under', 'socrates')],
      aristotle: [makeRelation('studied_under', 'plato')],
      laozi: [],
    });

    expect(Object.fromEntries(stepsFrom(edges, 'socrates'))).toEqual({
      socrates: 0,
      plato: 1,
      aristotle: 2,
    });
  });
});

describe('birthplaces', () => {
  const born = (id: string, place: string, lat: number, lon: number) =>
    makeThinker(id, { origin: { place, coordinates: { lat, lon } } });
  const placesOf = (thinkers: Thinker[]) =>
    birthplaces(compileGraph(makeDataset({ thinkers })).thinkers);

  it('counts one city under its several names, by the most used', () => {
    const places = placesOf([
      born('hokusai', 'Edo (Tokyo)', 35.68, 139.69),
      born('mishima', 'Tokyo', 35.68, 139.69),
      born('soseki', 'Tokyo', 35.7, 139.7),
    ]);

    expect(places).toEqual([{ name: 'Tokyo', thinkers: ['hokusai', 'mishima', 'soseki'] }]);
  });

  it('joins two names once a birthplace shows them to be one city', () => {
    const places = placesOf([
      born('allen', 'Brooklyn', 40.65, -73.95),
      born('james', 'New York City', 40.71, -74.01),
      born('sagan', 'Brooklyn, New York', 40.71, -74.01),
    ]);

    expect(places.map(({ thinkers }) => thinkers.length)).toEqual([3]);
  });

  it('keeps apart cities that only share a name', () => {
    const places = placesOf([
      born('hawthorne', 'Salem, Massachusetts', 42.52, -70.9),
      born('zerzan', 'Salem, Oregon', 44.94, -123.04),
    ]);

    expect(places).toHaveLength(2);
  });
});

describe('tallyBetweenGroups', () => {
  it('counts a tie for every school at each end', () => {
    const schools: Record<string, string[]> = {
      mises: ['austrian'],
      marx: ['marxist', 'hegelian'],
    };
    const { edges } = graphOf({ marx: [], mises: [makeRelation('critiqued', 'marx')] });

    expect(tallyBetweenGroups(criticisms(edges), (id) => schools[id]!)).toEqual([
      { from: 'austrian', to: 'hegelian', count: 1 },
      { from: 'austrian', to: 'marxist', count: 1 },
    ]);
  });
});

describe('relationsPerPair', () => {
  it('counts relations between two people whoever recorded them', () => {
    const { edges } = graphOf({
      kant: [],
      herder: [makeRelation('studied_under', 'kant'), makeRelation('critiqued', 'kant')],
      fichte: [makeRelation('influenced_by', 'kant')],
    });

    expect(relationsPerPair(edges)[0]).toEqual({ from: 'herder', to: 'kant', count: 2 });
  });
});

describe('mostAliveYear', () => {
  it('finds the first year with most lives overlapping, both ends included', () => {
    const { thinkers } = graphOf(
      { one: [], two: [], three: [] },
      {
        one: { born: { year: 1800 }, died: { year: 1850 } },
        two: { born: { year: 1850 }, died: { year: 1900 } },
        three: { born: { year: 1899 } },
      },
    );

    expect(mostAliveYear(thinkers)).toEqual({ year: 1850, count: 2 });
  });

  it('is unknown without dates', () => {
    expect(mostAliveYear([])).toBeUndefined();
  });
});

describe('countriesInfluenced', () => {
  it('counts each country once', () => {
    const bornIn = (country: string) => ({ origin: { place: 'A town', modern_country: country } });
    const graph = graphOf(
      {
        marx: [],
        lenin: [makeRelation('influenced_by', 'marx')],
        plekhanov: [makeRelation('influenced_by', 'marx')],
        gramsci: [makeRelation('influenced_by', 'marx')],
      },
      { lenin: bornIn('Russia'), plekhanov: bornIn('Russia'), gramsci: bornIn('Italy') },
    );

    expect(countriesInfluenced(graph)).toEqual([{ key: 'marx', count: 2 }]);
  });
});

describe('nations', () => {
  const people = [
    makeThinker('marx', { origin: { place: 'Trier', modern_country: 'Germany' } }),
    makeThinker('engels', { origin: { place: 'Barmen', modern_country: 'Germany' } }),
    makeThinker('nagarjuna', { country: 'India' }),
    makeThinker('stranger'),
  ];

  it('counts thinkers by birthplace, or by nationality without one', () => {
    expect(nations(people, []).map(({ name, thinkers }) => [name, thinkers])).toEqual([
      ['Germany', 2],
      ['India', 1],
    ]);
  });

  it('names the thinker with the most connections in each', () => {
    const [germany] = nations(people, [
      { key: 'marx', count: 5 },
      { key: 'engels', count: 3 },
    ]);

    expect(germany).toMatchObject({ mostConnected: ['marx'], connections: 5 });
  });

  it('names everyone who ties', () => {
    const [germany] = nations(people, [
      { key: 'marx', count: 5 },
      { key: 'engels', count: 5 },
    ]);

    expect(germany!.mostConnected).toEqual(['marx', 'engels']);
  });

  it('names no one where nobody has a connection', () => {
    expect(nations(people, [])[0]!.mostConnected).toEqual([]);
  });
});
