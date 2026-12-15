import { describe, expect, it } from 'vitest';
import { checkIntegrity } from './integrity.ts';
import { makeDataset, makeRelation, makeSchool, makeThinker } from './testing/factories.ts';

describe('checkIntegrity', () => {
  it('reports nothing for a consistent dataset', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('socrates', { born: { year: -470 }, died: { year: -399 } }),
        makeThinker('plato', {
          born: { year: -428 },
          schools: ['academy'],
          relations: [makeRelation('studied_under', 'socrates')],
        }),
      ],
      schools: [makeSchool('academy')],
    });

    expect(checkIntegrity(dataset)).toEqual([]);
  });

  it('reports an ID shared by a thinker and a school', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('stoa')],
      schools: [makeSchool('stoa')],
    });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({ level: 'error', entity: 'stoa' }),
    ]);
  });

  it('reports an era defined twice', () => {
    const era = { id: 'classical-greek', name: 'Classical Greek' };

    expect(checkIntegrity(makeDataset({ eras: [era, era] }))).toEqual([
      expect.objectContaining({ level: 'error', message: expect.stringContaining('twice') }),
    ]);
  });

  it('reports an unknown era', () => {
    const dataset = makeDataset({ thinkers: [makeThinker('plato', { eras: ['bronze-age'] })] });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({ entity: 'plato', message: 'unknown era "bronze-age"' }),
    ]);
  });

  it('reports an unknown school', () => {
    const dataset = makeDataset({ thinkers: [makeThinker('plato', { schools: ['lyceum'] })] });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({ entity: 'plato', message: 'unknown school "lyceum"' }),
    ]);
  });

  it('reports a relation to an unknown ID', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('plato', { relations: [makeRelation('studied_under', 'sokrates')] })],
    });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({ level: 'error', message: expect.stringContaining('"sokrates"') }),
    ]);
  });

  it('reports a relation to oneself', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('plato', { relations: [makeRelation('critiqued', 'plato')] })],
    });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({ message: 'critiqued relation targets itself' }),
    ]);
  });

  it('accepts a relation that targets a school', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('epicurus', { relations: [makeRelation('critiqued', 'academy')] })],
      schools: [makeSchool('academy')],
    });

    expect(checkIntegrity(dataset)).toEqual([]);
  });

  it('reports the same directed relation recorded twice', () => {
    const relation = makeRelation('critiqued', 'plato');
    const dataset = makeDataset({
      thinkers: [
        makeThinker('plato'),
        makeThinker('aristotle', { relations: [relation, relation] }),
      ],
    });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({
        entity: 'aristotle',
        message: expect.stringContaining('more than once'),
      }),
    ]);
  });

  it('accepts a directed relation in each direction between the same pair', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('marx', { relations: [makeRelation('critiqued', 'proudhon')] }),
        makeThinker('proudhon', { relations: [makeRelation('critiqued', 'marx')] }),
      ],
    });

    expect(checkIntegrity(dataset)).toEqual([]);
  });

  it('reports a symmetric relation recorded on both sides', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('marx', { relations: [makeRelation('collaborated', 'engels')] }),
        makeThinker('engels', { relations: [makeRelation('collaborated', 'marx')] }),
      ],
    });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({
        level: 'error',
        message: expect.stringContaining('symmetric relations belong on one side only'),
      }),
    ]);
  });

  it('warns when a student was born before their teacher', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('teacher', { born: { year: -400 } }),
        makeThinker('student', {
          born: { year: -450 },
          relations: [makeRelation('studied_under', 'teacher')],
        }),
      ],
    });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({ level: 'warning', entity: 'student' }),
    ]);
  });

  it('reports a death before birth', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('plato', { born: { year: -348 }, died: { year: -428 } })],
    });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({ level: 'error', entity: 'plato' }),
    ]);
  });
});
