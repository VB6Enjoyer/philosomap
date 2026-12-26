import { describe, expect, it } from 'vitest';
import { conceptSchema, thinkerSchema, tourSchema } from './schema.ts';

const minimalThinker = {
  id: 'zeno-of-elea',
  name: 'Zeno of Elea',
  kind: 'philosopher',
  tier: 2,
  eras: ['presocratic'],
  summary: 'Defended Parmenides with paradoxes.',
};

const validRelation = {
  type: 'studied_under',
  target: 'parmenides',
  confidence: 'documented',
  note: 'Pupil of Parmenides.',
  sources: ['Plato, Parmenides 127b'],
};

function parseThinker(overrides: Record<string, unknown>) {
  return thinkerSchema.safeParse({ ...minimalThinker, ...overrides });
}

describe('thinkerSchema', () => {
  it('accepts a thinker with only the required fields and fills in empty lists', () => {
    const result = thinkerSchema.parse(minimalThinker);

    expect(result).toMatchObject({ schools: [], fields: [], relations: [], works: [] });
  });

  it('accepts BCE years as negative numbers with an uncertainty flag', () => {
    expect(parseThinker({ born: { year: -490, circa: true } }).success).toBe(true);
  });

  it('accepts prizes won beside nominations for others', () => {
    const nobel = { won: [{ prize: 'literature', year: 1950 }], nominated: ['peace'] };
    expect(parseThinker({ nobel }).success).toBe(true);
  });

  it('rejects a Nobel record that names no prize', () => {
    expect(parseThinker({ nobel: {} }).success).toBe(false);
  });

  it('rejects a nomination for a prize that was won', () => {
    const nobel = { won: [{ prize: 'literature', year: 1950 }], nominated: ['literature'] };
    expect(parseThinker({ nobel }).success).toBe(false);
  });

  it('rejects year zero', () => {
    expect(parseThinker({ born: { year: 0 } }).success).toBe(false);
  });

  it('rejects unknown keys so typos are caught', () => {
    expect(parseThinker({ borne: { year: -490 } }).success).toBe(false);
  });

  it('rejects an ID that is not a lowercase slug', () => {
    expect(parseThinker({ id: 'Zeno_of_Elea' }).success).toBe(false);
  });

  it('rejects a tier outside 1 to 4', () => {
    expect(parseThinker({ tier: 5 }).success).toBe(false);
  });

  it('accepts a complete relation', () => {
    expect(parseThinker({ relations: [validRelation] }).success).toBe(true);
  });

  it('accepts a source checked by somebody on a date', () => {
    const sources = [{ text: 'Plato, Parmenides 127b', checked: { by: 'Ana', on: '2027-01-15' } }];
    expect(parseThinker({ relations: [{ ...validRelation, sources }] }).success).toBe(true);
  });

  it.each([
    ['a check without a name', { by: '', on: '2027-01-15' }],
    ['a check on a day that does not exist', { by: 'Ana', on: '2027-02-30' }],
    ['a source object without a check', undefined],
  ])('rejects %s', (_, checked) => {
    const sources = [{ text: 'Plato, Parmenides 127b', checked }];
    expect(parseThinker({ relations: [{ ...validRelation, sources }] }).success).toBe(false);
  });

  it('rejects a relation without sources', () => {
    expect(parseThinker({ relations: [{ ...validRelation, sources: [] }] }).success).toBe(false);
  });

  it('rejects an unknown relation type', () => {
    expect(parseThinker({ relations: [{ ...validRelation, type: 'admired' }] }).success).toBe(
      false,
    );
  });

  it('rejects an unknown confidence level', () => {
    expect(parseThinker({ relations: [{ ...validRelation, confidence: 'certain' }] }).success).toBe(
      false,
    );
  });

  it('accepts a public-domain image', () => {
    const image = {
      file: 'zeno-of-elea.webp',
      source: 'https://commons.wikimedia.org/wiki/File:Example.jpg',
      license: 'public-domain',
      credit: 'Unknown artist',
    };

    expect(parseThinker({ image }).success).toBe(true);
  });

  it('accepts an image under CC BY-SA with its version', () => {
    const image = {
      file: 'zeno-of-elea.webp',
      source: 'https://commons.wikimedia.org/wiki/File:Example.jpg',
      license: 'cc-by-sa-4.0',
      credit: 'Someone',
    };

    expect(parseThinker({ image }).success).toBe(true);
  });

  it('rejects an image under a licence that forbids commercial use', () => {
    const image = {
      file: 'zeno-of-elea.webp',
      source: 'https://commons.wikimedia.org/wiki/File:Example.jpg',
      license: 'cc-by-nc-4.0',
      credit: 'Someone',
    };

    expect(parseThinker({ image }).success).toBe(false);
  });

  it('rejects an image source that is not an https link, since the app links to it', () => {
    const image = {
      file: 'zeno-of-elea.webp',
      source: 'javascript:alert(1)',
      license: 'public-domain',
      credit: 'Unknown artist',
    };

    expect(parseThinker({ image }).success).toBe(false);
  });
});

const minimalTour = {
  id: 'socrates-to-the-stoics',
  title: 'From Socrates to the Stoics',
  summary: 'How a question in the agora became a school.',
  steps: [
    { thinker: 'socrates', text: 'It starts with Socrates.' },
    { thinker: 'antisthenes', text: 'Antisthenes kept his toughness.' },
  ],
};

describe('thinkerSchema origin', () => {
  const origin = (coordinates: unknown) => ({ place: 'Athens', coordinates });

  it('accepts coordinates in degrees, south and west negative', () => {
    expect(parseThinker({ origin: origin({ lat: -33.87, lon: -151.21 }) }).success).toBe(true);
  });

  it('rejects a latitude beyond the poles', () => {
    expect(parseThinker({ origin: origin({ lat: 91, lon: 23.73 }) }).success).toBe(false);
  });

  it('rejects a longitude beyond the antimeridian', () => {
    expect(parseThinker({ origin: origin({ lat: 37.98, lon: 181 }) }).success).toBe(false);
  });

  it('rejects coordinates missing a longitude', () => {
    expect(parseThinker({ origin: origin({ lat: 37.98 }) }).success).toBe(false);
  });
});

describe('thinkerSchema country', () => {
  it('accepts a country without a birthplace', () => {
    expect(parseThinker({ country: 'India' }).success).toBe(true);
  });

  it('accepts a country beside a birthplace in no known country', () => {
    expect(parseThinker({ origin: { place: 'Oddiyana' }, country: 'Pakistan' }).success).toBe(true);
  });

  it('rejects a country when the birthplace already gives one', () => {
    const origin = { place: 'Stagira', modern_country: 'Greece' };

    expect(parseThinker({ origin, country: 'Greece' }).success).toBe(false);
  });
});

describe('tourSchema', () => {
  it('accepts a tour of two steps', () => {
    expect(tourSchema.safeParse(minimalTour).success).toBe(true);
  });

  it('rejects a tour of a single step', () => {
    const result = tourSchema.safeParse({ ...minimalTour, steps: minimalTour.steps.slice(0, 1) });

    expect(result.success).toBe(false);
  });

  it('rejects a step without text', () => {
    const steps = [...minimalTour.steps, { thinker: 'zeno-of-citium', text: '  ' }];

    expect(tourSchema.safeParse({ ...minimalTour, steps }).success).toBe(false);
  });

  it('rejects unknown keys in a step so typos are caught', () => {
    const steps = [...minimalTour.steps, { thinker: 'zeno-of-citium', txt: 'Zeno.' }];

    expect(tourSchema.safeParse({ ...minimalTour, steps }).success).toBe(false);
  });
});

describe('conceptSchema', () => {
  const link = {
    thinker: 'hayek',
    role: 'developed',
    confidence: 'documented',
    note: 'Made it the centre of his social theory.',
    sources: ['Hayek, Law, Legislation and Liberty I (1973)'],
  };
  const concept = {
    id: 'spontaneous-order',
    name: 'Spontaneous order',
    summary: 'Order that arises from many actions without a designer.',
    thinkers: [link],
  };

  it('accepts a concept with a sourced link to a thinker', () => {
    expect(conceptSchema.parse(concept).thinkers).toEqual([link]);
  });

  it('rejects a concept that links to no thinker', () => {
    expect(conceptSchema.safeParse({ ...concept, thinkers: [] }).success).toBe(false);
  });

  it('rejects a link without a source', () => {
    const unsourced = { ...concept, thinkers: [{ ...link, sources: [] }] };

    expect(conceptSchema.safeParse(unsourced).success).toBe(false);
  });

  it('rejects a role outside the vocabulary', () => {
    const invented = { ...concept, thinkers: [{ ...link, role: 'admired' }] };

    expect(conceptSchema.safeParse(invented).success).toBe(false);
  });
});
