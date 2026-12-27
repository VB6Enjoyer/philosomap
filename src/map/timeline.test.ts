import { describe, expect, it } from 'vitest';
import { compileGraph } from '../data/compile.ts';
import { makeDataset, makeSchool, makeThinker } from '../data/testing/factories.ts';
import {
  CONCEPT_LANE,
  conceptBand,
  centuryTicks,
  spacedTicks,
  estimatedBirthYear,
  timelineLayout,
  UNAFFILIATED_LANE,
  xToYear,
  yearToX,
} from './timeline.ts';

describe('yearToX', () => {
  it('places later years further right', () => {
    expect(yearToX(-400)).toBeLessThan(yearToX(-300));
  });

  it('gives a century in antiquity less room than a recent century', () => {
    expect(yearToX(-300) - yearToX(-400)).toBeLessThan(yearToX(1900) - yearToX(1800));
  });
});

describe('estimatedBirthYear', () => {
  it('uses the birth year when known', () => {
    expect(estimatedBirthYear({ born: { year: -428 }, died: { year: -348 } })).toBe(-428);
  });

  it('estimates from the floruit, then from the death', () => {
    expect(estimatedBirthYear({ floruit: { year: -300 } })).toBe(-340);
    expect(estimatedBirthYear({ died: { year: -270 } })).toBe(-335);
  });

  it('returns undefined with no dates', () => {
    expect(estimatedBirthYear({})).toBeUndefined();
  });
});

describe('timelineLayout', () => {
  const graph = compileGraph(
    makeDataset({
      thinkers: [
        makeThinker('socrates', { born: { year: -470 } }),
        makeThinker('plato', { born: { year: -428 }, schools: ['academy'] }),
        makeThinker('speusippus', { born: { year: -408 }, schools: ['academy'] }),
        makeThinker('xenocrates', { born: { year: -396 }, schools: ['academy'] }),
        makeThinker('anonymous', { schools: ['academy'] }),
      ],
      schools: [makeSchool('academy', { name: 'Academy' })],
    }),
  );
  const layout = timelineLayout(graph);
  const position = (id: string) => layout.positions[id];

  it('orders lanes by their earliest member', () => {
    expect(layout.lanes.map((lane) => [lane.id, lane.label])).toEqual([
      [`${UNAFFILIATED_LANE}:classical-greek`, 'No school'],
      ['academy', 'Academy'],
    ]);
  });

  it('keeps the lanes of each era together, in the order the eras are listed', () => {
    const traditions = compileGraph(
      makeDataset({
        eras: [
          { id: 'classical-greek', name: 'Classical Greek' },
          { id: 'classical-chinese', name: 'Classical Chinese' },
        ],
        thinkers: [
          makeThinker('confucius', {
            born: { year: -551 },
            eras: ['classical-chinese'],
            schools: ['confucian'],
          }),
          makeThinker('laozi', { floruit: { year: -500 }, eras: ['classical-chinese'] }),
          makeThinker('socrates', { born: { year: -470 } }),
          makeThinker('plato', { born: { year: -428 }, schools: ['academy'] }),
        ],
        schools: [makeSchool('academy'), makeSchool('confucian', { eras: ['classical-chinese'] })],
      }),
    );

    expect(timelineLayout(traditions).lanes.map((lane) => lane.id)).toEqual([
      `${UNAFFILIATED_LANE}:classical-greek`,
      'academy',
      'confucian',
      `${UNAFFILIATED_LANE}:classical-chinese`,
    ]);
  });

  it('names the thinkers of the era that began last, for the camera to open on', () => {
    const traditions = compileGraph(
      makeDataset({
        eras: [
          { id: 'classical-greek', name: 'Classical Greek' },
          { id: 'classical-chinese', name: 'Classical Chinese' },
        ],
        thinkers: [
          makeThinker('confucius', { born: { year: -551 }, eras: ['classical-chinese'] }),
          makeThinker('socrates', { born: { year: -470 } }),
          makeThinker('plato', { born: { year: -428 } }),
        ],
      }),
    );

    expect(timelineLayout(traditions).openingIds).toEqual(['plato', 'socrates']);
  });

  it('opens on the lanes that began in the last era, leaving out members of older lanes', () => {
    const eras = [
      { id: 'hellenistic', name: 'Hellenistic' },
      { id: 'roman-imperial', name: 'Roman Imperial' },
    ];
    const stoicsAndRomans = compileGraph(
      makeDataset({
        eras,
        thinkers: [
          makeThinker('zeno-of-citium', {
            born: { year: -334 },
            eras: ['hellenistic'],
            schools: ['stoa'],
          }),
          makeThinker('seneca', {
            born: { year: -4 },
            eras: ['roman-imperial'],
            schools: ['stoa'],
          }),
          makeThinker('plutarch', { born: { year: 46 }, eras: ['roman-imperial'] }),
        ],
        schools: [makeSchool('stoa', { eras: ['hellenistic', 'roman-imperial'] })],
      }),
    );

    expect(timelineLayout(stoicsAndRomans).openingIds).toEqual(['plutarch']);
  });

  it('opens on the whole last era when all its members sit in older lanes', () => {
    const eras = [
      { id: 'hellenistic', name: 'Hellenistic' },
      { id: 'roman-imperial', name: 'Roman Imperial' },
    ];
    const stoics = compileGraph(
      makeDataset({
        eras,
        thinkers: [
          makeThinker('zeno-of-citium', {
            born: { year: -334 },
            eras: ['hellenistic'],
            schools: ['stoa'],
          }),
          makeThinker('seneca', {
            born: { year: -4 },
            eras: ['roman-imperial'],
            schools: ['stoa'],
          }),
        ],
        schools: [makeSchool('stoa', { eras: ['hellenistic', 'roman-imperial'] })],
      }),
    );

    expect(timelineLayout(stoics).openingIds).toEqual(['seneca']);
  });

  it('starts each lane at its earliest thinker', () => {
    expect(layout.lanes[1]?.startX).toBeCloseTo(yearToX(-428), 1);
  });

  it('places thinkers by birth year', () => {
    expect(position('socrates')?.x).toBeCloseTo(yearToX(-470), 1);
  });

  it('puts close contemporaries of one school on separate rows', () => {
    expect(position('speusippus')?.y).not.toBe(position('xenocrates')?.y);
  });

  it('lets thinkers share a row only when the earlier one’s label has room', () => {
    const lane = (firstName: string) =>
      timelineLayout(
        compileGraph(
          makeDataset({
            thinkers: [
              makeThinker('first', { name: firstName, born: { year: -500 }, schools: ['academy'] }),
              makeThinker('second', { born: { year: -300 }, schools: ['academy'] }),
            ],
            schools: [makeSchool('academy')],
          }),
        ),
      ).positions;

    const short = lane('Ion');
    const long = lane('Theophrastus of Eresus the Younger');

    expect(short.first?.y).toBe(short.second?.y);
    expect(long.first?.y).not.toBe(long.second?.y);
  });

  it('places undated thinkers at their lane’s average year', () => {
    expect(position('anonymous')?.x).toBeCloseTo(yearToX((-428 - 408 - 396) / 3), 1);
  });

  it('reports the span of years placed', () => {
    expect(layout.yearRange.first).toBe(-470);
    expect(layout.yearRange.last).toBe(-396);
  });
});

describe('centuryTicks', () => {
  it('covers the range in whole centuries', () => {
    expect(centuryTicks(-470, -396)).toEqual([-500, -400, -300]);
  });

  it('labels the start of the era as year 1, since there is no year 0', () => {
    expect(centuryTicks(-50, 50)).toEqual([-100, 1, 100]);
  });

  it('gives only years that have a place on the axis', () => {
    const ticks = centuryTicks(1950, 2004);

    expect(ticks).toEqual([1900, 2000]);
    expect(ticks.map(yearToX).every(Number.isFinite)).toBe(true);
  });
});

describe('spacedTicks', () => {
  const at = (years: number[], step: number) => years.map((year, i) => ({ year, x: i * step }));

  it('keeps every tick when they are far enough apart', () => {
    expect(spacedTicks(at([1700, 1800, 1900], 100), 50)).toEqual([1700, 1800, 1900]);
  });

  it('drops ticks crowding a rounder year, so compressed centuries do not overlap', () => {
    const ticks = at([-800, -700, -600, -500, -400, -300, -200, -100, 1], 10);
    expect(spacedTicks(ticks, 50)).toEqual([-500, 1]);
  });

  it('prefers millennia, then half-millennia, then centuries', () => {
    const ticks = [
      { year: 900, x: 0 },
      { year: 1000, x: 30 },
      { year: 1100, x: 60 },
      { year: 1400, x: 90 },
      { year: 1500, x: 120 },
    ];
    expect(spacedTicks(ticks, 50)).toEqual([1000, 1500]);
  });

  it('returns the kept years in order along the axis', () => {
    const ticks = at([1, 100, 200, 300, 400, 500], 60);
    expect(spacedTicks(ticks, 50)).toEqual([1, 100, 200, 300, 400, 500]);
  });
});

describe('xToYear', () => {
  it('undoes yearToX', () => {
    expect(xToYear(yearToX(-428))).toBeCloseTo(-428);
  });
});

describe('conceptBand', () => {
  it('places each concept at the year it arose, above the lanes of thinkers', () => {
    const { positions } = conceptBand([{ id: 'natural-law', name: 'Natural law', year: -384 }]);

    expect(positions['natural-law']!.x).toBeCloseTo(yearToX(-384), 1);
    // Lanes of thinkers run downwards from 0; sigma draws larger y higher up.
    expect(positions['natural-law']!.y).toBeGreaterThan(0);
  });

  it('puts concepts too close in time to share a row on rows of their own', () => {
    const { positions } = conceptBand([
      { id: 'natural-law', name: 'Natural law', year: -384 },
      { id: 'virtue-ethics', name: 'Virtue ethics', year: -383 },
    ]);

    expect(positions['natural-law']!.y).not.toBe(positions['virtue-ethics']!.y);
  });

  it('labels the band as a lane beginning at its earliest concept', () => {
    const { lane } = conceptBand([
      { id: 'natural-law', name: 'Natural law', year: -384 },
      { id: 'spontaneous-order', name: 'Spontaneous order', year: 1840 },
    ]);

    expect(lane).toMatchObject({ id: CONCEPT_LANE, label: 'Concepts' });
    expect(lane!.startX).toBeCloseTo(yearToX(-384), 1);
  });

  it('has no lane when there are no concepts', () => {
    expect(conceptBand([])).toEqual({ positions: {}, lane: null });
  });
});
