import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { erasFileSchema, thinkerSchema } from '../../src/data/schema.ts';
import { salvage } from './salvage.ts';

const RELATION = {
  type: 'studied_under',
  target: 'socrates',
  confidence: 'documented',
  note: 'His pupil.',
  sources: ['Plato, Apology'],
};
const PLATO = {
  id: 'plato',
  name: 'Plato',
  kind: 'philosopher',
  tier: 1,
  eras: ['classical-greek'],
  summary: 'Founded the Academy.',
};

function salvaged<Output>(raw: unknown, schema: z.ZodType<Output, unknown>): Output | undefined {
  const result = schema.safeParse(raw);
  if (result.success) throw new Error('the example is meant to be faulty');
  return salvage(raw, schema, result.error.issues);
}

describe('salvage', () => {
  it('drops the faulty relation and keeps the others', () => {
    const relations = [RELATION, { ...RELATION, target: 'homer', sources: [] }];

    expect(salvaged({ ...PLATO, relations }, thinkerSchema)?.relations).toEqual([RELATION]);
  });

  it('drops a faulty field the entry can do without', () => {
    const plato = salvaged({ ...PLATO, born: { year: 0 } }, thinkerSchema);

    expect(plato).toMatchObject({ id: 'plato' });
    expect(plato).not.toHaveProperty('born');
  });

  it('drops a field nobody knows', () => {
    expect(salvaged({ ...PLATO, sumary: 'A slip.' }, thinkerSchema)).toMatchObject(PLATO);
  });

  it('drops a list written as something else', () => {
    expect(salvaged({ ...PLATO, works: 'Republic' }, thinkerSchema)?.works).toEqual([]);
  });

  it('gives up on an entry without a name', () => {
    expect(salvaged({ ...PLATO, name: '' }, thinkerSchema)).toBeUndefined();
  });

  it('never publishes a draft whose status is misspelt', () => {
    expect(salvaged({ ...PLATO, status: 'drfat' }, thinkerSchema)).toBeUndefined();
  });

  it('gives up on a file that is empty or only text', () => {
    expect(salvaged(null, thinkerSchema)).toBeUndefined();
    expect(salvaged('Plato', thinkerSchema)).toBeUndefined();
  });

  it('keeps the sound eras of a list with a faulty one', () => {
    const eras = [{ id: 'classical-greek', name: 'Classical Greek' }, { id: 'Not a slug' }];

    expect(salvaged(eras, erasFileSchema)).toEqual([eras[0]]);
  });
});
