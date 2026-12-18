import { describe, expect, it } from 'vitest';
import { makeTour } from '../data/testing/factories.ts';
import { DEFAULT_VIEW, type MapViewState } from '../view.ts';
import { NO_FILTERS } from './filters.ts';
import { leaveTourUnlessOn, startTour, tourStep, tourStepThinker, toursInOrder } from './tours.ts';

const stoics = makeTour('stoics', {
  steps: [
    { thinker: 'zeno-of-citium', text: 'Zeno.' },
    { thinker: 'cleanthes', text: 'Cleanthes.' },
    { thinker: 'chrysippus', text: 'Chrysippus.' },
  ],
});
const academy = makeTour('academy', {
  title: 'The Academy',
  steps: [
    { thinker: 'plato', text: 'Plato.' },
    { thinker: 'aristotle', text: 'Aristotle.' },
  ],
});
const TOURS = [stoics, academy];

function viewWith(overrides: Partial<MapViewState>): MapViewState {
  return { ...DEFAULT_VIEW, ...overrides };
}

describe('tourStepThinker', () => {
  it('names the thinker the current step opens', () => {
    const view = viewWith({ tour: { id: 'stoics', step: 1 } });

    expect(tourStepThinker(view, TOURS)).toBe('cleanthes');
  });

  it('is null with no tour under way', () => {
    expect(tourStepThinker(DEFAULT_VIEW, TOURS)).toBeNull();
  });

  it('is null for a tour the dataset lacks', () => {
    expect(tourStepThinker(viewWith({ tour: { id: 'gone', step: 0 } }), TOURS)).toBeNull();
  });
});

describe('startTour', () => {
  it('opens the first step with every thinker shown, so no step is filtered out', () => {
    const narrowed = viewWith({
      layout: 'timeline',
      sizing: 'influence',
      focusDepth: 2,
      year: -300,
      filters: { ...NO_FILTERS, eras: new Set(['modern']) },
    });

    expect(startTour(narrowed, stoics)).toEqual({
      selection: { kind: 'thinker', id: 'zeno-of-citium' },
      view: viewWith({
        layout: 'timeline',
        sizing: 'influence',
        panel: 'tours',
        tour: { id: 'stoics', step: 0 },
      }),
    });
  });
});

describe('tourStep', () => {
  it('opens the thinker of the step and records it in the view', () => {
    const view = viewWith({ panel: 'tours', tour: { id: 'stoics', step: 0 } });

    expect(tourStep(view, stoics, 2)).toEqual({
      selection: { kind: 'thinker', id: 'chrysippus' },
      view: { ...view, tour: { id: 'stoics', step: 2 } },
    });
  });
});

describe('leaveTourUnlessOn', () => {
  const touring = viewWith({ panel: 'tours', tour: { id: 'stoics', step: 1 } });

  it('keeps the tour while the step’s own thinker is open', () => {
    expect(leaveTourUnlessOn(touring, { kind: 'thinker', id: 'cleanthes' }, TOURS)).toBe(touring);
  });

  it('leaves the tour, keeping its panel open, when another thinker is opened', () => {
    expect(leaveTourUnlessOn(touring, { kind: 'thinker', id: 'plato' }, TOURS)).toEqual(
      viewWith({ panel: 'tours' }),
    );
  });

  it('leaves the tour when a school is opened', () => {
    expect(leaveTourUnlessOn(touring, { kind: 'school', id: 'stoic' }, TOURS).tour).toBeNull();
  });

  it('leaves the tour when nothing is open', () => {
    expect(leaveTourUnlessOn(touring, null, TOURS).tour).toBeNull();
  });
});

describe('toursInOrder', () => {
  it('lists tours by when their first thinker was born', () => {
    const birthYears = new Map([
      ['zeno-of-citium', -334],
      ['plato', -428],
    ]);

    expect(toursInOrder(TOURS, (id) => birthYears.get(id)).map(({ id }) => id)).toEqual([
      'academy',
      'stoics',
    ]);
  });

  it('puts tours whose first thinker has no known year last, by title', () => {
    const order = toursInOrder(TOURS, (id) => (id === 'zeno-of-citium' ? -334 : undefined));

    expect(order.map(({ id }) => id)).toEqual(['stoics', 'academy']);
  });
});
