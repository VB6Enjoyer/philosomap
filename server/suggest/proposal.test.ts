import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { thinkerSchema } from '../../src/data/schema.ts';
import { SUGGESTION_LABELS, SuggestionError, proposeSuggestion } from './proposal.ts';
import type { RelationSuggestion, ThinkerSuggestion } from './request.ts';
import { fakeGitHub } from './testing.ts';

const relation = {
  type: 'critiqued' as const,
  // These tests read the real plato.yaml, so the target is somebody it can never record.
  target: 'descartes',
  confidence: 'scholarly' as const,
  note: 'Faults his Mind for explaining nothing in the Phaedo.',
  sources: ['Plato, Phaedo 97b–99d'],
};

const relationSuggestion: RelationSuggestion = {
  suggestion: 'relation',
  thinker: 'plato',
  relation,
};

const thinkerSuggestion: ThinkerSuggestion = {
  suggestion: 'thinker',
  thinker: {
    name: 'Hipparchia of Maroneia',
    kind: 'philosopher',
    era: 'hellenistic',
    wikidata: 'Q271883',
    summary: 'A Cynic who shared the life of Crates.',
    relations: [{ ...relation, type: 'studied_under', target: 'crates-of-thebes' }],
  },
};

function context(openHeads: string[] = []) {
  return { github: fakeGitHub(openHeads), openHeads, today: '2026-12-18', suffix: 'k1' };
}

async function refusal(promise: Promise<unknown>): Promise<{ status: number; message: string }> {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  if (!(error instanceof SuggestionError))
    throw new Error(`expected a refusal, got ${String(error)}`);
  return { status: error.status, message: error.message };
}

describe('proposeSuggestion for a relation', () => {
  it('adds the relation to the thinker’s file, replacing the version on the base branch', async () => {
    const proposal = await proposeSuggestion(relationSuggestion, context());

    expect(proposal.path).toBe('data/thinkers/plato.yaml');
    expect(proposal.replacing).toBe('sha:data/thinkers/plato.yaml');
    expect(thinkerSchema.parse(parse(proposal.text)).relations.at(-1)).toEqual(relation);
  });

  it('titles the commit and the pull request in Conventional Commits form', async () => {
    const proposal = await proposeSuggestion(relationSuggestion, context());

    expect(proposal.title).toBe('feat(data): suggest that plato critiqued descartes');
    expect(proposal.commitMessage.split('\n')[0]).toBe(proposal.title);
    expect(proposal.labels).toEqual(SUGGESTION_LABELS);
  });

  it('falls back to a shorter title when the IDs would make it too long', async () => {
    const proposal = await proposeSuggestion(
      {
        ...relationSuggestion,
        thinker: 'harriet-taylor-mill',
        relation: { ...relation, type: 'influenced_by', target: 'john-stuart-mill' },
      },
      context(),
    );

    expect(proposal.title).toBe('feat(data): suggest a relation for harriet-taylor-mill');
  });

  it('names both thinkers in the pull request, with the reader’s credit', async () => {
    const proposal = await proposeSuggestion({ ...relationSuggestion, credit: 'Ana' }, context());

    expect(proposal.body).toContain('Plato critiqued René Descartes (scholarly)');
    expect(proposal.body).toContain('**Suggested by:** Ana');
  });

  it('refuses a relation the map already records', async () => {
    const recorded = { ...relation, type: 'critiqued' as const, target: 'gorgias' };

    expect(
      await refusal(proposeSuggestion({ ...relationSuggestion, relation: recorded }, context())),
    ).toMatchObject({ status: 409 });
  });

  it('refuses a relation already waiting for review', async () => {
    const waiting = ['suggestion/relation-plato-critiqued-descartes-abc'];

    expect(await refusal(proposeSuggestion(relationSuggestion, context(waiting)))).toMatchObject({
      status: 409,
      message: 'This relation has already been suggested and is waiting for review.',
    });
  });

  it('refuses a thinker or target that is not on the map', async () => {
    expect(
      await refusal(proposeSuggestion({ ...relationSuggestion, thinker: 'nobody' }, context())),
    ).toMatchObject({ status: 404 });
    expect(
      await refusal(
        proposeSuggestion(
          { ...relationSuggestion, relation: { ...relation, target: 'nobody' } },
          context(),
        ),
      ),
    ).toMatchObject({ status: 404 });
  });

  it('accepts a school as the target', async () => {
    const proposal = await proposeSuggestion(
      { ...relationSuggestion, relation: { ...relation, target: 'stoic' } },
      context(),
    );

    expect(proposal.body).toContain('Plato critiqued Stoicism');
  });
});

describe('proposeSuggestion for a thinker', () => {
  it('writes a new draft file named after the thinker', async () => {
    const proposal = await proposeSuggestion(thinkerSuggestion, context());

    expect(proposal.path).toBe('data/thinkers/hipparchia-of-maroneia.yaml');
    expect(proposal.replacing).toBeUndefined();
    expect(thinkerSchema.parse(parse(proposal.text)).status).toBe('draft');
    expect(proposal.title).toBe('feat(data): suggest hipparchia-of-maroneia as a draft thinker');
  });

  it('links the Wikidata item in the pull request', async () => {
    const proposal = await proposeSuggestion(thinkerSuggestion, context());

    expect(proposal.body).toContain('https://www.wikidata.org/wiki/Q271883');
  });

  it('refuses a thinker already in the dataset', async () => {
    const plato = {
      ...thinkerSuggestion,
      thinker: { ...thinkerSuggestion.thinker, name: 'Plato' },
    };

    expect(await refusal(proposeSuggestion(plato, context()))).toMatchObject({ status: 409 });
  });

  it('refuses an unknown era', async () => {
    const wrongEra = {
      ...thinkerSuggestion,
      thinker: { ...thinkerSuggestion.thinker, era: 'bronze-age' },
    };

    expect(await refusal(proposeSuggestion(wrongEra, context()))).toMatchObject({ status: 400 });
  });

  it('keeps backticks in the reader’s name from breaking out of the code span', async () => {
    const tricky = {
      ...thinkerSuggestion,
      thinker: { ...thinkerSuggestion.thinker, name: 'Hipparchia` [x](https://example.org)' },
    };

    const proposal = await proposeSuggestion(tricky, context());

    expect(proposal.body).toContain('`Hipparchia [x](https://example.org)`');
  });
});
