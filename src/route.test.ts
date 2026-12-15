import { describe, expect, it } from 'vitest';
import { parseHash, toHash } from './route.ts';

describe('parseHash', () => {
  it('reads a thinker link', () => {
    expect(parseHash('#/thinker/zeno-of-elea')).toEqual({ kind: 'thinker', id: 'zeno-of-elea' });
  });

  it('reads a school link', () => {
    expect(parseHash('#/school/academy')).toEqual({ kind: 'school', id: 'academy' });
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
});

describe('toHash', () => {
  it('round-trips with parseHash', () => {
    const selection = { kind: 'thinker' as const, id: 'plato' };

    expect(parseHash(toHash(selection))).toEqual(selection);
  });

  it('writes an empty route when nothing is selected', () => {
    expect(toHash(null)).toBe('#/');
  });
});
