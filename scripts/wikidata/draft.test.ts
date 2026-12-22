import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { checkIntegrity } from '../../src/data/integrity.ts';
import { thinkerSchema } from '../../src/data/schema.ts';
import { makeDataset, makeThinker } from '../../src/data/testing/factories.ts';
import { PROPERTY } from './entity.ts';
import { buildDraft, guessEra, renderDraft, slugify, type DraftInput } from './draft.ts';
import { item, makeEntity, statement, text, time } from './testing.ts';

const PHILOSOPHER = 'Q4964182';
const BIOLOGIST = 'Q864503';
const POET = 'Q49757';
const LOGIC = 'Q8078';

const aristotle = makeEntity({
  aliases: ['the Stagirite', 'Aristotle'],
  claims: {
    [PROPERTY.dateOfBirth]: [statement(time('-0384'))],
    [PROPERTY.dateOfDeath]: [statement(time('-0322'))],
    [PROPERTY.nativeName]: [statement(text('Ἀριστοτέλης'))],
    [PROPERTY.occupation]: [statement(item(BIOLOGIST)), statement(item(PHILOSOPHER))],
    [PROPERTY.fieldOfWork]: [statement(item(LOGIC)), statement(item('Q5891'))],
    [PROPERTY.studentOf]: [statement(item('Q859'))],
    [PROPERTY.influencedBy]: [statement(item('Q859')), statement(item('Q913'))],
    [PROPERTY.student]: [statement(item('Q8409')), statement(item('Q160362'))],
  },
});

const input: DraftInput = {
  entity: aristotle,
  id: 'aristotle',
  era: 'classical-greek',
  tier: 3,
  birthplace: { name: 'Stagira', country: 'Greece' },
  thinkerIdsByItem: new Map([
    ['Q859', 'plato'],
    ['Q160362', 'theophrastus'],
  ]),
  itemLabels: new Map([['Q913', 'Socrates']]),
  importedOn: '2026-12-15',
};

describe('buildDraft', () => {
  const { thinker, comments } = buildDraft(input);

  it('copies names, dates, origin and the Wikidata ID', () => {
    expect(thinker).toMatchObject({
      id: 'aristotle',
      status: 'draft',
      name: 'Aristotle',
      native_name: 'Ἀριστοτέλης',
      alt_names: ['the Stagirite'],
      born: { year: -384 },
      died: { year: -322 },
      origin: { place: 'Stagira', modern_country: 'Greece' },
      eras: ['classical-greek'],
      wikidata: 'Q868',
    });
  });

  it('picks the most telling occupation as the kind', () => {
    expect(thinker.kind).toBe('philosopher');
  });

  it('keeps only fields of work it knows', () => {
    expect(thinker.fields).toEqual(['logic']);
  });

  it('turns claims about people in the dataset into relations to review', () => {
    expect(thinker.relations.map((relation) => [relation.type, relation.target])).toEqual([
      ['studied_under', 'plato'],
      ['influenced_by', 'plato'],
    ]);
    expect(thinker.relations[0]?.note).toMatch(/^TODO/);
  });

  it('lists people not in the dataset in the comments', () => {
    expect(comments).toContain('  - Socrates (Q913)');
  });

  it('lists students, whose own files hold the relation', () => {
    expect(comments).toContain('  - data/thinkers/theophrastus.yaml');
    expect(comments).toContain('  - Q8409, not in the dataset yet');
  });

  it('leaves the summary as a placeholder', () => {
    expect(thinker.summary).toMatch(/^TODO/);
  });

  it('files someone with no known occupation as a philosopher and says so', () => {
    const draft = buildDraft({ ...input, entity: makeEntity({ claims: {} }) });

    expect(draft.thinker.kind).toBe('philosopher');
    expect(draft.comments.join('\n')).toMatch(/No known occupation/);
  });

  it('chooses writer over statesman', () => {
    const borges = makeEntity({
      claims: { [PROPERTY.occupation]: [statement(item('Q82955')), statement(item(POET))] },
    });

    expect(buildDraft({ ...input, entity: borges }).thinker.kind).toBe('writer');
  });

  it('files a sociologist as a sociologist rather than a scientist', () => {
    const weber = makeEntity({
      claims: { [PROPERTY.occupation]: [statement(item('Q901')), statement(item('Q2306091'))] },
    });

    expect(buildDraft({ ...input, entity: weber }).thinker.kind).toBe('sociologist');
  });

  it('files a pope who was also a philosopher as a religious leader', () => {
    const pope = makeEntity({
      claims: { [PROPERTY.occupation]: [statement(item(PHILOSOPHER)), statement(item('Q19546'))] },
    });

    expect(buildDraft({ ...input, entity: pope }).thinker.kind).toBe('religious-leader');
  });

  it('files a rabbi who was also a philosopher as a philosopher', () => {
    const maimonides = makeEntity({
      claims: { [PROPERTY.occupation]: [statement(item('Q133485')), statement(item(PHILOSOPHER))] },
    });

    expect(buildDraft({ ...input, entity: maimonides }).thinker.kind).toBe('philosopher');
  });

  it('files a rabbi with no other telling occupation as a religious leader', () => {
    const hillel = makeEntity({ claims: { [PROPERTY.occupation]: [statement(item('Q133485'))] } });

    expect(buildDraft({ ...input, entity: hillel }).thinker.kind).toBe('religious-leader');
  });

  it('files a business person who also wrote books as an entrepreneur', () => {
    const carnegie = makeEntity({
      claims: { [PROPERTY.occupation]: [statement(item('Q36180')), statement(item('Q43845'))] },
    });

    expect(buildDraft({ ...input, entity: carnegie }).thinker.kind).toBe('entrepreneur');
  });

  it('files an economist who also ran a business as an economist', () => {
    const cantillon = makeEntity({
      claims: { [PROPERTY.occupation]: [statement(item('Q131524')), statement(item('Q188094'))] },
    });

    expect(buildDraft({ ...input, entity: cantillon }).thinker.kind).toBe('economist');
  });

  it('files a painter as an artist', () => {
    const durer = makeEntity({ claims: { [PROPERTY.occupation]: [statement(item('Q1028181'))] } });

    expect(buildDraft({ ...input, entity: durer }).thinker.kind).toBe('artist');
  });

  it('files a composer as a musician', () => {
    const schoenberg = makeEntity({
      claims: { [PROPERTY.occupation]: [statement(item('Q36834'))] },
    });

    expect(buildDraft({ ...input, entity: schoenberg }).thinker.kind).toBe('musician');
  });

  it('uses the floruit only when birth and death are unknown', () => {
    const euclid = makeEntity({ claims: { [PROPERTY.floruit]: [statement(time('-0300'))] } });

    expect(buildDraft({ ...input, entity: euclid }).thinker.floruit).toEqual({ year: -300 });
    expect(thinker.floruit).toBeUndefined();
  });

  it('refuses an entity without an English name', () => {
    const nameless = { ...aristotle, labels: {} };

    expect(() => buildDraft({ ...input, entity: nameless })).toThrow(/no English label/);
  });
});

describe('renderDraft', () => {
  const yaml = renderDraft(buildDraft(input));

  it('writes a file that passes the schema', () => {
    expect(thinkerSchema.safeParse(parse(yaml)).success).toBe(true);
  });

  it('writes a draft the integrity checks accept, placeholders and all', () => {
    const draft = thinkerSchema.parse(parse(yaml));
    const dataset = makeDataset({ thinkers: [makeThinker('plato'), draft] });

    expect(checkIntegrity(dataset)).toEqual([]);
  });

  it('starts with the review instructions as comments', () => {
    expect(yaml.split('\n')[0]).toBe(
      '# Draft imported from Wikidata Q868 on 2026-12-15; hidden from the map until reviewed.',
    );
  });

  it('writes dates and short lists inline, like the hand-written files', () => {
    expect(yaml).toContain('born: { year: -384 }');
    expect(yaml).toContain('eras: [ classical-greek ]');
  });
});

describe('slugify', () => {
  it('makes a lowercase, hyphenated ID without accents', () => {
    expect(slugify('Zeno of Citium')).toBe('zeno-of-citium');
    expect(slugify('Pierre-Joseph Proudhon')).toBe('pierre-joseph-proudhon');
    expect(slugify('Nāgārjuna')).toBe('nagarjuna');
  });
});

describe('guessEra', () => {
  const thinkers = [
    makeThinker('thales', { born: { year: -624 }, eras: ['presocratic'] }),
    makeThinker('plato', { born: { year: -428 }, eras: ['classical-greek'] }),
    makeThinker('euclid', { floruit: { year: -300 }, eras: ['hellenistic'] }),
  ];

  it('takes the era of the thinker born nearest in time', () => {
    expect(guessEra({ born: { year: -410 } }, thinkers)).toBe('classical-greek');
    expect(guessEra({ died: { year: -270 } }, thinkers)).toBe('hellenistic');
  });

  it('gives up without dates', () => {
    expect(guessEra({}, thinkers)).toBeUndefined();
  });
});
