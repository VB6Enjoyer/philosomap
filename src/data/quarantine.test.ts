import { describe, expect, it } from 'vitest';
import { compileGraph } from './compile.ts';
import { checkIntegrity } from './integrity.ts';
import { isTooMuchSetAside, quarantine } from './quarantine.ts';
import {
  makeConcept,
  makeDataset,
  makeRelation,
  makeSchool,
  makeThinker,
  makeTour,
} from './testing/factories.ts';

const ids = (entries: { id: string }[]) => entries.map(({ id }) => id);

describe('quarantine', () => {
  it('leaves a sound dataset as it is', () => {
    const dataset = makeDataset({ thinkers: [makeThinker('plato')] });

    expect(quarantine(dataset)).toEqual({ dataset, issues: [] });
  });

  it('takes out only the relation that points at nobody', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('socrates'),
        makeThinker('plato', {
          relations: [
            makeRelation('studied_under', 'socrates'),
            makeRelation('influenced_by', 'nobody'),
          ],
        }),
      ],
    });

    const { dataset: sound, issues } = quarantine(dataset);

    expect(sound.thinkers[1]?.relations.map(({ target }) => target)).toEqual(['socrates']);
    expect(issues).toEqual([
      expect.objectContaining({ entity: 'plato', message: expect.stringContaining('"nobody"') }),
    ]);
  });

  it('keeps the first of two relations recorded twice', () => {
    const relation = () => makeRelation('studied_under', 'socrates');
    const dataset = makeDataset({
      thinkers: [
        makeThinker('socrates'),
        makeThinker('plato', { relations: [relation(), relation()] }),
      ],
    });

    expect(quarantine(dataset).dataset.thinkers[1]?.relations).toHaveLength(1);
  });

  it('takes out the second file of one person, with the relations to it', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('confucius', { wikidata: 'Q4604' }),
        makeThinker('kongzi', { wikidata: 'Q4604' }),
        makeThinker('mencius', { relations: [makeRelation('influenced_by', 'kongzi')] }),
      ],
    });

    const { dataset: sound, issues } = quarantine(dataset);

    expect(ids(sound.thinkers)).toEqual(['confucius', 'mencius']);
    expect(sound.thinkers[1]?.relations).toEqual([]);
    expect(issues.map(({ entity }) => entity)).toEqual(['kongzi', 'mencius']);
  });

  it('takes out dates that cannot both be right, and keeps the thinker', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('plato', { born: { year: -348 }, died: { year: -428 } })],
    });

    const [plato] = quarantine(dataset).dataset.thinkers;

    expect(plato).toMatchObject({ id: 'plato' });
    expect(plato).not.toHaveProperty('born');
    expect(plato).not.toHaveProperty('died');
  });

  it('takes out an unknown school or era from the lists naming it', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('plato', { eras: ['classical-greek', 'bronze-age'], schools: ['lyceum'] }),
      ],
    });

    expect(quarantine(dataset).dataset.thinkers[0]).toMatchObject({
      eras: ['classical-greek'],
      schools: [],
    });
  });

  it('takes out an entry left without any era', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('plato'), makeThinker('gilgamesh', { eras: ['bronze-age'] })],
    });

    expect(ids(quarantine(dataset).dataset.thinkers)).toEqual(['plato']);
  });

  it('shortens a tour that names an unknown thinker, and takes it out when too little is left', () => {
    const step = (thinker: string) => ({ thinker, text: 'A stop.' });
    const dataset = makeDataset({
      thinkers: [makeThinker('socrates'), makeThinker('plato')],
      tours: [
        makeTour('long', { steps: [step('socrates'), step('nobody'), step('plato')] }),
        makeTour('short', { steps: [step('socrates'), step('nobody')] }),
      ],
    });

    const { tours } = quarantine(dataset).dataset;

    expect(ids(tours)).toEqual(['long']);
    expect(tours[0]?.steps.map(({ thinker }) => thinker)).toEqual(['socrates', 'plato']);
  });

  it('takes out a concept none of whose thinkers is known', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('plato')],
      concepts: [makeConcept('forms', ['plato', 'nobody']), makeConcept('nothing', ['nobody'])],
    });

    expect(ids(quarantine(dataset).dataset.concepts)).toEqual(['forms']);
  });

  it('takes out a thinker still holding placeholders', () => {
    const dataset = makeDataset({
      thinkers: [makeThinker('plato'), makeThinker('zeno', { summary: 'TODO' })],
    });

    expect(ids(quarantine(dataset).dataset.thinkers)).toEqual(['plato']);
  });

  it('leaves a dataset that passes every check and can be compiled', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('socrates'),
        makeThinker('draft', { status: 'draft' }),
        makeThinker('plato', {
          relations: [
            makeRelation('studied_under', 'socrates'),
            makeRelation('critiqued', 'plato'),
            makeRelation('critiqued', 'draft'),
          ],
        }),
      ],
      schools: [makeSchool('plato'), makeSchool('academy')],
    });

    const sound = quarantine(dataset).dataset;

    expect(checkIntegrity(sound)).toEqual([]);
    expect(compileGraph(sound).edges).toHaveLength(1);
  });

  it('does not take warnings for errors', () => {
    const dataset = makeDataset({
      thinkers: [
        makeThinker('teacher', { born: { year: -400 } }),
        makeThinker('student', {
          born: { year: -420 },
          relations: [makeRelation('studied_under', 'teacher')],
        }),
      ],
    });

    expect(quarantine(dataset).issues).toEqual([]);
  });
});

describe('isTooMuchSetAside', () => {
  it('lets a few files go', () => {
    expect(isTooMuchSetAside(98, 100)).toBe(false);
  });

  it('stops when more than a twentieth of the files are lost', () => {
    expect(isTooMuchSetAside(90, 100)).toBe(true);
  });

  it('stops when nothing is left, or there was nothing', () => {
    expect(isTooMuchSetAside(0, 0)).toBe(true);
  });
});
