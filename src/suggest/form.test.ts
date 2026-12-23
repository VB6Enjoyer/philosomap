import { describe, expect, it } from 'vitest';
import { LIMITS, suggestionSchema } from '../../server/suggest/request.ts';
import {
  EMPTY_RELATION,
  FORM_LIMITS,
  buildRelationSuggestion,
  buildThinkerSuggestion,
  parseSources,
  parseYear,
  type RelationDraft,
  type ThinkerDraft,
} from './form.ts';

const RELATION: RelationDraft = {
  type: 'critiqued',
  target: 'parmenides',
  confidence: 'documented',
  note: '  Argued against the One.  ',
  sources: 'Plato, Parmenides\n\n  Aristotle, Physics I  \n',
};

const THINKER: ThinkerDraft = {
  name: ' Melissus of Samos ',
  nativeName: '',
  kind: 'philosopher',
  born: 'c. 470 BCE',
  died: '',
  era: 'presocratic',
  wikidata: 'q312883',
  summary: 'An Eleatic philosopher and admiral.',
  relations: [{ ...RELATION, type: 'influenced_by' }],
};

describe('parseYear', () => {
  it('reads a year before the common era as negative', () => {
    expect(parseYear('384 BCE')).toEqual({ year: -384 });
  });

  it('reads BC, a minus sign and lower case the same way', () => {
    expect(parseYear('384 bc')).toEqual({ year: -384 });
    expect(parseYear('-384')).toEqual({ year: -384 });
  });

  it('reads a plain year or one marked CE or AD as positive', () => {
    expect(parseYear('1724')).toEqual({ year: 1724 });
    expect(parseYear('1724 CE')).toEqual({ year: 1724 });
    expect(parseYear('50 AD')).toEqual({ year: 50 });
  });

  it('marks a year written with c., ca. or circa as approximate', () => {
    expect(parseYear('c. 470 BCE')).toEqual({ year: -470, circa: true });
    expect(parseYear('ca 1100')).toEqual({ year: 1100, circa: true });
    expect(parseYear('circa 1100')).toEqual({ year: 1100, circa: true });
  });

  it('returns null for an empty field', () => {
    expect(parseYear('   ')).toBeNull();
  });

  it('refuses text that is not a year', () => {
    expect(() => parseYear('fifth century')).toThrow('is not a year');
  });

  it('refuses year zero', () => {
    expect(() => parseYear('0')).toThrow('no year zero');
  });

  it('refuses a year given as both negative and BCE', () => {
    expect(() => parseYear('-384 BCE')).toThrow('gives the era twice');
  });
});

describe('parseSources', () => {
  it('takes one trimmed source per non-empty line', () => {
    expect(parseSources('A\n\n  B  \r\n')).toEqual(['A', 'B']);
  });
});

describe('buildRelationSuggestion', () => {
  it('builds a request the endpoint accepts', () => {
    const built = buildRelationSuggestion('zeno-of-elea', RELATION, ' Ana ');
    expect(built).toEqual({
      ok: true,
      request: {
        suggestion: 'relation',
        thinker: 'zeno-of-elea',
        relation: {
          type: 'critiqued',
          target: 'parmenides',
          confidence: 'documented',
          note: 'Argued against the One.',
          sources: ['Plato, Parmenides', 'Aristotle, Physics I'],
        },
        credit: 'Ana',
      },
    });
    expect(built.ok && suggestionSchema.safeParse(built.request).success).toBe(true);
  });

  it('leaves out an empty credit', () => {
    const built = buildRelationSuggestion('zeno-of-elea', RELATION, '  ');
    expect(built.ok && 'credit' in built.request).toBe(false);
  });

  it('asks for the thinker when none is picked', () => {
    expect(buildRelationSuggestion(null, RELATION, '')).toEqual({
      ok: false,
      error: 'Pick the thinker the relation belongs to.',
    });
  });

  it('asks for the other side when none is picked', () => {
    const built = buildRelationSuggestion('zeno-of-elea', EMPTY_RELATION, '');
    expect(built).toEqual({ ok: false, error: 'Pick who the relation is with.' });
  });

  it('refuses a thinker related to themselves', () => {
    const built = buildRelationSuggestion('parmenides', RELATION, '');
    expect(built.ok).toBe(false);
  });

  it('asks for a note and a source', () => {
    expect(buildRelationSuggestion('plato', { ...RELATION, note: ' ' }, '').ok).toBe(false);
    expect(buildRelationSuggestion('plato', { ...RELATION, sources: '\n' }, '')).toEqual({
      ok: false,
      error: 'Give at least one source.',
    });
  });

  it('refuses more sources than the endpoint takes', () => {
    const sources = Array.from({ length: FORM_LIMITS.sources + 1 }, (_, n) => `S${n}`).join('\n');
    expect(buildRelationSuggestion('plato', { ...RELATION, sources }, '').ok).toBe(false);
  });
});

describe('buildThinkerSuggestion', () => {
  it('builds a request the endpoint accepts, reading years and the Wikidata ID', () => {
    const built = buildThinkerSuggestion(THINKER, '');
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.request.thinker).toMatchObject({
      name: 'Melissus of Samos',
      born: { year: -470, circa: true },
      wikidata: 'Q312883',
    });
    expect(built.request.thinker).not.toHaveProperty('died');
    expect(built.request.thinker).not.toHaveProperty('native_name');
    expect(suggestionSchema.safeParse(built.request).success).toBe(true);
  });

  it('names the year that could not be read', () => {
    const built = buildThinkerSuggestion({ ...THINKER, died: 'later' }, '');
    expect(built).toEqual({
      ok: false,
      error: 'Year: “later” is not a year such as 384 BCE or c. 1724.',
    });
  });

  it('refuses a death before the birth', () => {
    const built = buildThinkerSuggestion({ ...THINKER, born: '400', died: '300' }, '');
    expect(built.ok).toBe(false);
  });

  it('words impossible dates of a band for a band', () => {
    const band = { ...THINKER, kind: 'band' as const, born: '1978', died: '1975' };
    expect(buildThinkerSuggestion(band, '')).toEqual({
      ok: false,
      error: 'The band disbands before it is formed.',
    });
  });

  it('refuses a malformed Wikidata ID', () => {
    expect(buildThinkerSuggestion({ ...THINKER, wikidata: 'melissus' }, '').ok).toBe(false);
  });

  it('says which relation needs fixing', () => {
    const relations = [RELATION, EMPTY_RELATION];
    expect(buildThinkerSuggestion({ ...THINKER, relations }, '')).toEqual({
      ok: false,
      error: 'Relation 2: Pick who the relation is with.',
    });
  });

  it('asks for at least one relation', () => {
    expect(buildThinkerSuggestion({ ...THINKER, relations: [] }, '').ok).toBe(false);
  });
});

describe('FORM_LIMITS', () => {
  it('matches the limits the endpoint enforces', () => {
    expect(FORM_LIMITS).toEqual(LIMITS);
  });
});
