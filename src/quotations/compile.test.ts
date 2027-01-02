import { describe, expect, it } from 'vitest';
import type { Details } from '../data/schema.ts';
import { compileQuotations } from './compile.ts';
import { makeQuotedWork } from './testing/factories.ts';

const TIE = 'plato:studied_under:socrates';

function relationsCiting(...sources: Details['edges'][string]['sources']): Details['edges'] {
  return { [TIE]: { note: 'A note.', sources } };
}

describe('compileQuotations', () => {
  it('files a passage under the citation it is evidence for', () => {
    const checked = { by: 'Ana Ruiz', on: '2027-01-15' };
    const { quotations, problems } = compileQuotations(
      [makeQuotedWork([{ relations: [TIE], place: '34a', text: 'ὁρῶ' }])],
      relationsCiting('Plutarch, Moralia', { text: 'Plato, Apology 34a and 38b', checked }),
    );

    expect(problems).toEqual([]);
    expect(quotations[TIE]?.['Plato, Apology 34a and 38b']).toEqual([
      { place: '34a', text: 'ὁρῶ', language: 'grc', copyrighted: false },
    ]);
  });

  it('keeps several passages of one citation in the order of the file', () => {
    const { quotations } = compileQuotations(
      [
        makeQuotedWork([
          { relations: [TIE], place: '34a', text: 'one' },
          { relations: [TIE], place: '38b', text: 'two' },
        ]),
      ],
      relationsCiting('Plato, Apology 34a and 38b'),
    );

    expect(quotations[TIE]?.['Plato, Apology 34a and 38b']?.map(({ text }) => text)).toEqual([
      'one',
      'two',
    ]);
  });

  it('names the translator only beside a translation', () => {
    const passages = [
      { relations: [TIE], place: '34a', text: 'one', translation: 'I see' },
      { relations: [TIE], place: '34a', text: 'two' },
    ];
    const { quotations } = compileQuotations(
      [makeQuotedWork(passages, { translator: 'Benjamin Jowett' })],
      relationsCiting('Plato, Apology 34a'),
    );

    expect(quotations[TIE]?.['Plato, Apology 34a']?.map(({ translator }) => translator)).toEqual([
      'Benjamin Jowett',
      undefined,
    ]);
  });

  it('names the translator of the passage before that of the work', () => {
    const passage = { relations: [TIE], place: '34a', text: 'one', translation: 'I see' };
    const { quotations } = compileQuotations(
      [
        makeQuotedWork([passage, { ...passage, translator: 'Ana Ruiz' }], {
          translator: 'Benjamin Jowett',
        }),
      ],
      relationsCiting('Plato, Apology 34a'),
    );

    expect(quotations[TIE]?.['Plato, Apology 34a']?.map(({ translator }) => translator)).toEqual([
      'Benjamin Jowett',
      'Ana Ruiz',
    ]);
  });

  it('reports and leaves out a passage whose place is no longer cited', () => {
    const { quotations, problems } = compileQuotations(
      [makeQuotedWork([{ relations: [TIE], place: '34a', text: 'one' }])],
      relationsCiting('Plato, Apology 38b'),
    );

    expect(quotations).toEqual({});
    expect(problems).toEqual([
      {
        work: 'plato-apology',
        message: `relation "${TIE}" has no citation of "Plato, Apology" at 34a`,
      },
    ]);
  });

  it.each(['II.60', 'VII.6'])('does not take II.6 for %s', (cited) => {
    const { problems } = compileQuotations(
      [makeQuotedWork([{ relations: [TIE], place: 'II.6', text: 'one' }])],
      relationsCiting(`Plato, Apology ${cited}`),
    );

    expect(problems).toHaveLength(1);
  });

  it.each([
    ['483b', '482c–527e'],
    ['482c', '482c–527e'],
    ['483d', '482c–527'],
    ['568b', '568a–c'],
    ['VIII.55', 'VIII.54–56'],
    ['2.47.3', '2.47.1–4'],
    ['338c', '331d and 336b–354c'],
    ['1115c', '1114f–1116e'],
    ['1121f', '1121e–1122a'],
  ])('finds %s within the cited range %s', (place, cited) => {
    const { problems } = compileQuotations(
      [makeQuotedWork([{ relations: [TIE], place, text: 'one' }])],
      relationsCiting(`Plato, Apology ${cited}`),
    );

    expect(problems).toEqual([]);
  });

  it.each([
    ['482b', '482c–527e'],
    ['568d', '568a–c'],
    ['VIII.57', 'VIII.54–56'],
    ['IX.55', 'VIII.54–56'],
    ['340a', '331d and 341b–354c'],
  ])('reports %s as outside the cited range %s', (place, cited) => {
    const { problems } = compileQuotations(
      [makeQuotedWork([{ relations: [TIE], place, text: 'one' }])],
      relationsCiting(`Plato, Apology ${cited}`),
    );

    expect(problems).toHaveLength(1);
  });

  it('reports a second file for the same work, which would get round the word limit', () => {
    const passages = [{ relations: [TIE], place: '34a', text: 'one' }];
    const { problems } = compileQuotations(
      [makeQuotedWork(passages), makeQuotedWork(passages, { id: 'apology-again' })],
      relationsCiting('Plato, Apology 34a'),
    );

    expect(problems).toEqual([
      { work: 'apology-again', message: '"Plato, Apology" already has a file' },
    ]);
  });
});
