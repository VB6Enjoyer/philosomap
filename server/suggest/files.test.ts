import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { resolveConfig } from 'prettier';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { formatYaml } from '../../scripts/data/formatYaml.ts';
import { thinkerSchema, type Relation } from '../../src/data/schema.ts';
import {
  DATA_FORMAT,
  DuplicateRelationError,
  draftThinkerFile,
  isDraftFile,
  withRelation,
} from './files.ts';
import type { ThinkerSuggestion } from './request.ts';

const PLATO_FILE = path.resolve(import.meta.dirname, '../../data/thinkers/plato.yaml');
const THINKER_FILE = path.resolve(import.meta.dirname, '../../data/thinkers/new-thinker.yaml');

const relation = {
  type: 'critiqued',
  // These tests read the real plato.yaml, so the target is somebody it can never record.
  target: 'descartes',
  confidence: 'scholarly',
  note: 'Mocks his "Mind" in the Phaedo: it promised causes: but gave none — #1 complaint.',
  sources: ['Plato, Phaedo 97b–99d'],
} satisfies Relation;

/** Whether `npm run format` would leave the text as it is. */
async function isFormatted(text: string): Promise<boolean> {
  return (await formatYaml(text, THINKER_FILE)) === text;
}

describe('DATA_FORMAT', () => {
  it('matches the project’s Prettier settings for data files', async () => {
    expect(await resolveConfig(PLATO_FILE)).toEqual(DATA_FORMAT);
  });
});

describe('draftThinkerFile', () => {
  const suggestion: ThinkerSuggestion = {
    suggestion: 'thinker',
    thinker: {
      name: 'Hipparchia of Maroneia',
      kind: 'philosopher',
      born: { year: -350, circa: true },
      era: 'hellenistic',
      wikidata: 'Q271883',
      summary:
        'A Cynic philosopher who chose the life of Crates of Thebes over her family’s wealth, and who, the sources say, argued in public as freely as any man of the school; later writers kept her sayings.',
      relations: [{ ...relation, type: 'studied_under', target: 'crates-of-thebes' }],
    },
  };

  it('writes a valid thinker marked as a draft', async () => {
    const text = await draftThinkerFile('hipparchia', suggestion, '2026-12-18');
    const thinker = thinkerSchema.parse(parse(text));

    expect(thinker).toMatchObject({
      id: 'hipparchia',
      status: 'draft',
      name: 'Hipparchia of Maroneia',
      eras: ['hellenistic'],
      wikidata: 'Q271883',
      born: { year: -350, circa: true },
    });
    expect(thinker.relations).toEqual(suggestion.thinker.relations);
  });

  it('says in a comment where it came from and how to publish it', async () => {
    const text = await draftThinkerFile('hipparchia', suggestion, '2026-12-18');

    expect(text).toMatch(/^# Suggested by a reader .* on 2026-12-18/);
    expect(text).toContain('delete `status: draft`');
  });

  it('is formatted as npm run format would leave it', async () => {
    expect(await isFormatted(await draftThinkerFile('hipparchia', suggestion, '2026-12-18'))).toBe(
      true,
    );
  });
});

describe('withRelation', () => {
  it('adds the relation after the last one and leaves the rest of the file as written', async () => {
    const original = await readFile(PLATO_FILE, 'utf8');

    const updated = await withRelation(original, relation);

    expect(updated.startsWith(original)).toBe(true);
    expect(thinkerSchema.parse(parse(updated)).relations.at(-1)).toEqual(relation);
    expect(await isFormatted(updated)).toBe(true);
  });

  it('starts a relations list in a file that has none', async () => {
    const original =
      'id: thales\nname: Thales\nkind: philosopher\ntier: 1\neras: [presocratic]\nsummary: First.\n';

    const updated = await withRelation(original, relation);

    expect(thinkerSchema.parse(parse(updated)).relations).toEqual([relation]);
    expect(await isFormatted(updated)).toBe(true);
  });

  it('replaces an empty relations list', async () => {
    const original =
      'id: thales\nname: Thales\nkind: philosopher\ntier: 1\neras: [presocratic]\nsummary: First.\nrelations: []\n';

    const updated = await withRelation(original, relation);

    expect(thinkerSchema.parse(parse(updated)).relations).toEqual([relation]);
    expect(updated).not.toContain('[]\n');
  });

  it('refuses a relation the file already records', async () => {
    const original = await readFile(PLATO_FILE, 'utf8');
    const recorded = thinkerSchema.parse(parse(original)).relations[0] as Relation;

    await expect(withRelation(original, recorded)).rejects.toBeInstanceOf(DuplicateRelationError);
  });
});

describe('isDraftFile', () => {
  it('tells drafts from published files', () => {
    expect(isDraftFile('id: a\nstatus: draft\n')).toBe(true);
    expect(isDraftFile('id: a\n')).toBe(false);
  });
});
