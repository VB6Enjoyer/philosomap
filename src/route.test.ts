import { describe, expect, it } from 'vitest';
import { DEFAULT_VIEW } from './view.ts';
import { parseHash, parseLocation, toHash } from './route.ts';

describe('parseHash', () => {
  it('reads a thinker link', () => {
    expect(parseHash('#/thinker/zeno-of-elea')).toEqual({ kind: 'thinker', id: 'zeno-of-elea' });
  });

  it('reads a school link', () => {
    expect(parseHash('#/school/academy')).toEqual({ kind: 'school', id: 'academy' });
  });

  it('reads a concept link', () => {
    expect(parseHash('#/concept/natural-law')).toEqual({ kind: 'concept', id: 'natural-law' });
  });

  it('returns null for an empty hash', () => {
    expect(parseHash('')).toBeNull();
  });

  it('returns null for an unknown kind', () => {
    expect(parseHash('#/era/hellenistic')).toBeNull();
  });

  it('returns null for an ID that is not a slug', () => {
    expect(parseHash('#/thinker/<script>')).toBeNull();
  });

  it('reads the selection of a link that also names a view', () => {
    expect(parseHash('#/thinker/plato?layout=timeline')).toEqual({ kind: 'thinker', id: 'plato' });
  });
});

describe('parseLocation', () => {
  it('reads the selection and the view', () => {
    expect(parseLocation('#/thinker/plato?layout=timeline')).toEqual({
      selection: { kind: 'thinker', id: 'plato' },
      view: { ...DEFAULT_VIEW, layout: 'timeline' },
    });
  });

  it('reads a view with nothing selected', () => {
    expect(parseLocation('#/?focus=1').view).toEqual({ ...DEFAULT_VIEW, focusDepth: 1 });
  });

  it('has no view for a link that names none', () => {
    expect(parseLocation('#/thinker/plato').view).toBeNull();
  });
});

describe('toHash', () => {
  it('round-trips with parseHash', () => {
    const selection = { kind: 'thinker' as const, id: 'plato' };

    expect(parseHash(toHash(selection))).toEqual(selection);
  });

  it('writes an empty route when nothing is selected', () => {
    expect(toHash(null)).toBe('#/');
  });

  it('adds the view after the selection', () => {
    expect(
      toHash({ kind: 'school', id: 'stoicism' }, { ...DEFAULT_VIEW, layout: 'timeline' }),
    ).toBe('#/school/stoicism?layout=timeline');
  });

  it('adds nothing for the default view', () => {
    expect(toHash({ kind: 'thinker', id: 'plato' }, DEFAULT_VIEW)).toBe('#/thinker/plato');
  });
});
