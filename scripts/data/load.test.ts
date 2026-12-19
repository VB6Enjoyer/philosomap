import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadDataset } from './load.ts';

const ERAS = '- id: classical-greek\n  name: Classical Greek\n';
const SOCRATES = `
id: socrates
name: Socrates
kind: philosopher
tier: 1
eras: [classical-greek]
summary: Questioned Athenians.
`;

const TOUR = `
id: socratics
title: The Socratics
summary: Who learned from Socrates.
steps:
  - thinker: socrates
    text: The teacher.
  - thinker: plato
    text: The pupil.
`;

let dataDir: string;

beforeEach(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), 'philosomap-data-'));
});

afterEach(async () => {
  await rm(dataDir, { recursive: true, force: true });
});

async function writeDataFile(relativePath: string, content: string): Promise<void> {
  const filePath = path.join(dataDir, relativePath);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, content);
}

describe('loadDataset', () => {
  it('loads eras, thinkers and schools from valid files', async () => {
    await writeDataFile('eras.yaml', ERAS);
    await writeDataFile('thinkers/socrates.yaml', SOCRATES);
    await writeDataFile(
      'schools/socratic.yaml',
      'id: socratic\nname: Socratic circle\neras: [classical-greek]\nsummary: Companions.\n',
    );

    const { dataset, problems } = await loadDataset(dataDir);

    expect(problems).toEqual([]);
    expect(dataset.eras.map((era) => era.id)).toEqual(['classical-greek']);
    expect(dataset.thinkers.map((thinker) => thinker.id)).toEqual(['socrates']);
    expect(dataset.schools.map((school) => school.id)).toEqual(['socratic']);
  });

  it('loads tours, one per file', async () => {
    await writeDataFile('eras.yaml', ERAS);
    await writeDataFile('tours/socratics.yaml', TOUR);

    const { dataset, problems } = await loadDataset(dataDir);

    expect(problems).toEqual([]);
    expect(dataset.tours.map((tour) => tour.id)).toEqual(['socratics']);
  });

  it('loads concepts, one per file', async () => {
    await writeDataFile('eras.yaml', ERAS);
    await writeDataFile('thinkers/socrates.yaml', SOCRATES);
    await writeDataFile(
      'concepts/elenchus.yaml',
      [
        'id: elenchus',
        'name: Elenchus',
        'summary: Testing a claim by questions.',
        'thinkers:',
        '  - thinker: socrates',
        '    role: originated',
        '    confidence: traditional',
        '    note: The method of the early dialogues.',
        '    sources: [Plato, Apology 21b-23b]',
        '',
      ].join('\n'),
    );

    const { dataset, problems } = await loadDataset(dataDir);

    expect(problems).toEqual([]);
    expect(dataset.concepts.map((concept) => concept.id)).toEqual(['elenchus']);
  });

  it('treats a missing tours directory as no tours', async () => {
    await writeDataFile('eras.yaml', ERAS);

    const { dataset, problems } = await loadDataset(dataDir);

    expect(problems).toEqual([]);
    expect(dataset.tours).toEqual([]);
  });

  it('reports a tour whose ID does not match the file name', async () => {
    await writeDataFile('eras.yaml', ERAS);
    await writeDataFile('tours/socratic-circle.yaml', TOUR);

    const { dataset, problems } = await loadDataset(dataDir);

    expect(problems).toEqual([
      {
        file: 'tours/socratic-circle.yaml',
        message: expect.stringContaining('expected "socratic-circle"'),
      },
    ]);
    expect(dataset.tours).toEqual([]);
  });

  it('treats a missing schools directory as no schools', async () => {
    await writeDataFile('eras.yaml', ERAS);
    await writeDataFile('thinkers/socrates.yaml', SOCRATES);

    const { dataset, problems } = await loadDataset(dataDir);

    expect(problems).toEqual([]);
    expect(dataset.schools).toEqual([]);
  });

  it('reports a missing eras file', async () => {
    const { problems } = await loadDataset(dataDir);

    expect(problems).toEqual([expect.objectContaining({ file: 'eras.yaml' })]);
  });

  it('reports invalid YAML with the file it is in and keeps loading the rest', async () => {
    await writeDataFile('eras.yaml', ERAS);
    await writeDataFile('thinkers/plato.yaml', 'id: plato\nname: [unclosed\n');
    await writeDataFile('thinkers/socrates.yaml', SOCRATES);

    const { dataset, problems } = await loadDataset(dataDir);

    expect(problems).toEqual([expect.objectContaining({ file: 'thinkers/plato.yaml' })]);
    expect(dataset.thinkers.map((thinker) => thinker.id)).toEqual(['socrates']);
  });

  it('reports a file that fails its schema, naming the field', async () => {
    await writeDataFile('eras.yaml', ERAS);
    await writeDataFile('thinkers/socrates.yaml', SOCRATES.replace('tier: 1', 'tier: 9'));

    const { problems } = await loadDataset(dataDir);

    expect(problems).toEqual([
      { file: 'thinkers/socrates.yaml', message: expect.stringContaining('tier') },
    ]);
  });

  it('reports an ID that does not match the file name', async () => {
    await writeDataFile('eras.yaml', ERAS);
    await writeDataFile('thinkers/sokrates.yaml', SOCRATES);

    const { dataset, problems } = await loadDataset(dataDir);

    expect(problems).toEqual([
      { file: 'thinkers/sokrates.yaml', message: expect.stringContaining('expected "sokrates"') },
    ]);
    expect(dataset.thinkers).toEqual([]);
  });

  it('reports a file without the .yaml extension instead of skipping it', async () => {
    await writeDataFile('eras.yaml', ERAS);
    await writeDataFile('thinkers/socrates.yml', SOCRATES);

    const { problems } = await loadDataset(dataDir);

    expect(problems).toEqual([expect.objectContaining({ file: 'thinkers/socrates.yml' })]);
  });

  it('reports an image that is not in the images directory', async () => {
    await writeDataFile('eras.yaml', ERAS);
    await writeDataFile(
      'thinkers/socrates.yaml',
      `${SOCRATES}image:
  file: socrates.webp
  source: https://commons.wikimedia.org/wiki/File:Socrates.jpg
  license: public-domain
  credit: Roman copy
`,
    );

    const { problems } = await loadDataset(dataDir);

    expect(problems).toEqual([
      {
        file: 'thinkers/socrates.yaml',
        message: expect.stringMatching(/^image "images\/socrates.webp" does not exist/),
      },
      {
        file: 'thinkers/socrates.yaml',
        message: expect.stringMatching(/^image "images\/small\/socrates.webp" does not exist/),
      },
    ]);
  });

  it('reports a portrait without the small copy the map draws', async () => {
    await writeDataFile('eras.yaml', ERAS);
    await writeDataFile('images/socrates.webp', 'image');
    await writeDataFile(
      'thinkers/socrates.yaml',
      `${SOCRATES}image:
  file: socrates.webp
  source: https://commons.wikimedia.org/wiki/File:Socrates.jpg
  license: public-domain
  credit: Roman copy
`,
    );

    const { problems } = await loadDataset(dataDir);

    expect(problems).toEqual([
      {
        file: 'thinkers/socrates.yaml',
        message:
          'image "images/small/socrates.webp" does not exist; ' +
          'npm run fetch:image -- socrates downloads it',
      },
    ]);
  });
});
