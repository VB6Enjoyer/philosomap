import { describe, expect, it } from 'vitest';
import { compileGraph } from './data/compile.ts';
import { makeDataset, makeSchool, makeThinker } from './data/testing/factories.ts';
import { NO_FILTERS } from './explore/filters.ts';
import { DEFAULT_VIEW, keepKnownView, parseView, viewQuery, type MapViewState } from './view.ts';

function viewWith(overrides: Partial<MapViewState>): MapViewState {
  return { ...DEFAULT_VIEW, ...overrides };
}

const NARROWED: MapViewState = viewWith({
  layout: 'timeline',
  sizing: 'influence',
  focusDepth: 2,
  generations: 3,
  year: -350,
  filters: {
    eras: new Set(['hellenistic', 'classical-greek']),
    schools: new Set(['stoicism']),
    fields: new Set(['ethics']),
    kinds: new Set(['philosopher']),
    relationTypes: new Set(['critiqued']),
    minimumCertainty: 'documented',
  },
});

describe('viewQuery', () => {
  it('is empty for the default view', () => {
    expect(viewQuery(DEFAULT_VIEW)).toBe('');
  });

  it('writes only what differs from the default view', () => {
    expect(viewQuery(viewWith({ layout: 'timeline' }))).toBe('layout=timeline');
  });

  it('writes the lineage layout and its generations', () => {
    expect(viewQuery(viewWith({ layout: 'lineage', generations: 1 }))).toBe('layout=lineage&gen=1');
  });

  it('writes the year of the time slider, negative before the common era', () => {
    expect(viewQuery(viewWith({ year: -350 }))).toBe('year=-350');
  });

  it('writes sizing by influence', () => {
    expect(viewQuery(viewWith({ sizing: 'influence' }))).toBe('size=influence');
  });

  it('writes the values of a filter sorted and comma-separated', () => {
    expect(
      viewQuery(viewWith({ filters: { ...NO_FILTERS, eras: new Set(['b-era', 'a-era']) } })),
    ).toBe('era=a-era,b-era');
  });

  it('writes the path while the path panel shows one', () => {
    const view = viewWith({ panel: 'path', pathEnds: { fromId: 'plato', toId: 'euclid' } });

    expect(viewQuery(view)).toBe('path=plato,euclid');
  });

  it('leaves out the path while the path panel is closed', () => {
    const view = viewWith({ panel: null, pathEnds: { fromId: 'plato', toId: 'euclid' } });

    expect(viewQuery(view)).toBe('');
  });

  it('leaves out a path with only one end', () => {
    const view = viewWith({ panel: 'path', pathEnds: { fromId: 'plato', toId: null } });

    expect(viewQuery(view)).toBe('');
  });
});

describe('parseView', () => {
  it('returns null when the link names no view', () => {
    expect(parseView('')).toBeNull();
  });

  it('round-trips with viewQuery', () => {
    expect(parseView(viewQuery(NARROWED))).toEqual(NARROWED);
  });

  it('opens the path panel on the path a link names', () => {
    expect(parseView('path=plato,euclid')).toEqual(
      viewWith({ panel: 'path', pathEnds: { fromId: 'plato', toId: 'euclid' } }),
    );
  });

  it('reads commas written as %2C', () => {
    expect(parseView('era=a-era%2Cb-era')?.filters.eras).toEqual(new Set(['a-era', 'b-era']));
  });

  it('falls back to the default for an unknown layout, sizing, focus depth or certainty', () => {
    expect(parseView('layout=spiral&size=huge&focus=9&gen=0&certainty=sure')).toEqual(DEFAULT_VIEW);
  });

  it('ignores a year that is not a whole number', () => {
    expect(parseView('year=1650.5')).toEqual(DEFAULT_VIEW);
  });

  it('ignores an empty year', () => {
    expect(parseView('year=')).toEqual(DEFAULT_VIEW);
  });

  it('drops filter values outside the vocabulary', () => {
    const view = parseView('field=ethics,alchemy&kind=wizard&relation=critiqued,hated&era=<b>');

    expect(view?.filters).toEqual({
      ...NO_FILTERS,
      fields: new Set(['ethics']),
      relationTypes: new Set(['critiqued']),
    });
  });

  it('ignores a path without two valid ends', () => {
    expect(parseView('path=plato')).toEqual(DEFAULT_VIEW);
  });
});

describe('keepKnownView', () => {
  const graph = compileGraph(
    makeDataset({
      thinkers: [makeThinker('plato'), makeThinker('euclid')],
      schools: [makeSchool('academy')],
    }),
  );

  it('drops eras and schools the dataset does not have', () => {
    const view = viewWith({
      filters: {
        ...NO_FILTERS,
        eras: new Set(['classical-greek', 'renamed-era']),
        schools: new Set(['academy', 'gone']),
      },
    });

    expect(keepKnownView(view, graph).filters).toEqual({
      ...NO_FILTERS,
      eras: new Set(['classical-greek']),
      schools: new Set(['academy']),
    });
  });

  it('keeps a path between two known thinkers', () => {
    const view = viewWith({ panel: 'path', pathEnds: { fromId: 'plato', toId: 'euclid' } });

    expect(keepKnownView(view, graph)).toEqual(view);
  });

  it('drops a path to an unknown thinker and closes the panel', () => {
    const view = viewWith({ panel: 'path', pathEnds: { fromId: 'plato', toId: 'nobody' } });

    expect(keepKnownView(view, graph)).toEqual(DEFAULT_VIEW);
  });
});
