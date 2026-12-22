import { describe, expect, it } from 'vitest';
import { checkIntegrity } from './integrity.ts';
import {
  makeConcept,
  makeDataset,
  makeRelation,
  makeSchool,
  makeThinker,
  makeTour,
} from './testing/factories.ts';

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

  it('reports two thinkers with the same Wikidata ID', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('confucius', { name: 'Confucius', wikidata: 'Q4604' }),
        makeThinker('kongzi', { name: 'Kongzi', wikidata: 'Q4604' }),
      ],
    });

    expect(checkIntegrity(dataset)).toEqual([
      {
        level: 'error',
        entity: 'kongzi',
        message: 'has the same Wikidata ID (Q4604) as "confucius"; merge the two files',
      },
    ]);
  });

  it('reports two thinkers whose names differ only in case, accents or hyphens', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('leon', { name: 'Jean-León Pérez' }),
        makeThinker('jean-leon-perez', { name: 'Jean Leon Perez' }),
      ],
    });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({
        level: 'error',
        entity: 'jean-leon-perez',
        message: expect.stringContaining('same name as "leon"'),
      }),
    ]);
  });

  it("reports a thinker named like another thinker's alternative name", () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('savitri-devi', { name: 'Savitri Devi', alt_names: ['Maximiani Portas'] }),
        makeThinker('portas', { name: 'Maximiani Portas' }),
      ],
    });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({ level: 'error', entity: 'portas' }),
    ]);
  });

  it("reports a thinker whose alternative name is another thinker's name", () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('portas', { name: 'Maximiani Portas' }),
        makeThinker('savitri-devi', { name: 'Savitri Devi', alt_names: ['Maximiani Portas'] }),
      ],
    });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({ level: 'error', entity: 'savitri-devi' }),
    ]);
  });

  it('allows two thinkers to share an alternative name', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('shen-buhai', { name: 'Shen Buhai', alt_names: ['Shenzi'] }),
        makeThinker('shen-dao', { name: 'Shen Dao', alt_names: ['Shenzi'] }),
      ],
    });

    expect(checkIntegrity(dataset)).toEqual([]);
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

  it('reports a published thinker that links to a draft', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('chrysippus', { status: 'draft' }),
        makeThinker('carneades', { relations: [makeRelation('critiqued', 'chrysippus')] }),
      ],
    });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({
        level: 'error',
        entity: 'carneades',
        message: expect.stringContaining('draft "chrysippus"'),
      }),
    ]);
  });

  it('lets a draft link to anyone', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('zeno'),
        makeThinker('cleanthes', {
          status: 'draft',
          relations: [makeRelation('studied_under', 'zeno')],
        }),
      ],
    });

    expect(checkIntegrity(dataset)).toEqual([]);
  });

  it('reports every placeholder left in a published thinker', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('zeno'),
        makeThinker('cleanthes', {
          summary: 'TODO: write a summary.',
          relations: [makeRelation('studied_under', 'zeno', { sources: ['TODO: cite a source'] })],
        }),
      ],
    });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({
        level: 'error',
        entity: 'cleanthes',
        message: expect.stringContaining('summary, studied_under zeno'),
      }),
    ]);
  });

  it('allows placeholders in drafts', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('cleanthes', { status: 'draft', summary: 'TODO: write a summary.' })],
    });

    expect(checkIntegrity(dataset)).toEqual([]);
  });

  it('does not mistake words that contain the placeholder for it', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('mystic', { summary: 'Wrote on the TODOS of being.' })],
    });

    expect(checkIntegrity(dataset)).toEqual([]);
  });
});

describe('checkIntegrity on tours', () => {
  const socratics = (thinkerIds: string[]) =>
    makeTour('socratics', {
      steps: thinkerIds.map((thinker) => ({ thinker, text: `About ${thinker}.` })),
    });

  it('reports nothing for a tour of published thinkers', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('socrates'), makeThinker('plato')],
      tours: [socratics(['socrates', 'plato'])],
    });

    expect(checkIntegrity(dataset)).toEqual([]);
  });

  it('reports a step naming an unknown thinker', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('socrates')],
      tours: [socratics(['socrates', 'platon'])],
    });

    expect(checkIntegrity(dataset)).toEqual([
      { level: 'error', entity: 'socratics', message: 'step 2 names unknown thinker "platon"' },
    ]);
  });

  it('reports a step naming a draft, which the map leaves out', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('socrates'), makeThinker('plato', { status: 'draft' })],
      tours: [socratics(['socrates', 'plato'])],
    });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({ level: 'error', entity: 'socratics' }),
    ]);
  });
});

describe('checkIntegrity on concepts', () => {
  it('reports nothing for a concept linked to published thinkers', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('hayek'), makeThinker('menger')],
      concepts: [makeConcept('spontaneous-order', ['menger', 'hayek'])],
    });

    expect(checkIntegrity(dataset)).toEqual([]);
  });

  it('reports a link to an unknown thinker', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('hayek')],
      concepts: [makeConcept('spontaneous-order', ['hayek', 'hayak'])],
    });

    expect(checkIntegrity(dataset)).toEqual([
      {
        level: 'error',
        entity: 'spontaneous-order',
        message: 'links to unknown thinker "hayak"',
      },
    ]);
  });

  it('reports a link to a draft, which the map leaves out', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('hayek', { status: 'draft' })],
      concepts: [makeConcept('spontaneous-order', ['hayek'])],
    });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({ level: 'error', entity: 'spontaneous-order' }),
    ]);
  });

  it('reports a thinker linked to the same concept twice', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('hayek')],
      concepts: [makeConcept('spontaneous-order', ['hayek', 'hayek'])],
    });

    expect(checkIntegrity(dataset)).toEqual([
      {
        level: 'error',
        entity: 'spontaneous-order',
        message: 'links to "hayek" more than once',
      },
    ]);
  });

  it('reports a concept ID shared with a thinker', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('stoicism')],
      concepts: [makeConcept('stoicism', ['stoicism'])],
    });

    expect(checkIntegrity(dataset)).toEqual([
      expect.objectContaining({ level: 'error', entity: 'stoicism' }),
    ]);
  });
});
