import { describe, expect, it } from 'vitest';
import { GitHubError } from './github.ts';
import {
  HONEYPOT_FIELD,
  MAX_BODY_CHARS,
  MAX_OPEN_SUGGESTIONS,
  handleSuggestion,
  type SuggestionDependencies,
} from './handle.ts';
import { fakeGitHub, type FakeGitHub } from './testing.ts';

const SITE = 'https://philosomap.example';

const suggestion = {
  suggestion: 'relation',
  thinker: 'plato',
  relation: {
    type: 'critiqued',
    // These tests read the real plato.yaml, so the target is somebody it can never record.
    target: 'descartes',
    confidence: 'scholarly',
    note: 'Faults his Mind for explaining nothing in the Phaedo.',
    sources: ['Plato, Phaedo 97b–99d'],
  },
};

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`${SITE}/api/suggest`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: SITE, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function dependencies(overrides: Partial<SuggestionDependencies> = {}) {
  const github: FakeGitHub = fakeGitHub();
  return {
    github,
    deps: {
      github,
      allowVisitor: () => true,
      today: () => '2026-12-18',
      uniqueSuffix: () => 'k1',
      ...overrides,
    } satisfies SuggestionDependencies,
  };
}

async function answer(request: Request, deps: SuggestionDependencies) {
  const response = await handleSuggestion(request, deps);
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

describe('handleSuggestion', () => {
  it('opens a pull request and answers with its address', async () => {
    const { github, deps } = dependencies();

    const result = await answer(post(suggestion), deps);

    expect(result).toEqual({
      status: 201,
      body: { ok: true, url: 'https://github.com/example/pull/1' },
    });
    expect(github.proposals[0]?.branch).toBe('suggestion/relation-plato-critiqued-descartes-k1');
  });

  it('opens an issue for a report and answers with its address', async () => {
    const { github, deps } = dependencies();
    const report = { suggestion: 'report', report: 'bug', message: 'The map is blank.' };

    expect(await answer(post(report), deps)).toEqual({
      status: 201,
      body: { ok: true, url: 'https://github.com/example/issues/1' },
    });
    expect(github.issues[0]?.title).toBe('Bug: The map is blank.');
    expect(github.proposals).toEqual([]);
  });

  it('only accepts POST', async () => {
    const { deps } = dependencies();

    const response = await handleSuggestion(new Request(`${SITE}/api/suggest`), deps);

    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe('POST');
  });

  it('refuses a request sent from another site’s page', async () => {
    const { deps } = dependencies();

    expect(
      (await answer(post(suggestion, { origin: 'https://elsewhere.example' }), deps)).status,
    ).toBe(403);
  });

  it('refuses a body longer than the limit without reading it as a suggestion', async () => {
    const { github, deps } = dependencies();

    const result = await answer(post('x'.repeat(MAX_BODY_CHARS + 1)), deps);

    expect(result.status).toBe(413);
    expect(github.proposals).toEqual([]);
  });

  it('says what is wrong with an invalid suggestion', async () => {
    const { deps } = dependencies();
    const noSources = { ...suggestion, relation: { ...suggestion.relation, sources: [] } };

    expect(await answer(post(noSources), deps)).toEqual({
      status: 400,
      body: { ok: false, error: 'relation.sources: needs a source' },
    });
  });

  it('refuses a body that is not JSON', async () => {
    const { deps } = dependencies();

    expect((await answer(post('{not json'), deps)).status).toBe(400);
  });

  it('pretends to accept a suggestion with the hidden field filled in, and sends nothing', async () => {
    const { github, deps } = dependencies();

    const result = await answer(post({ ...suggestion, [HONEYPOT_FIELD]: 'https://spam' }), deps);

    expect(result).toEqual({ status: 202, body: { ok: true, url: null } });
    expect(github.proposals).toEqual([]);
  });

  it('accepts the hidden field left empty, as the form sends it', async () => {
    const { deps } = dependencies();

    expect((await answer(post({ ...suggestion, [HONEYPOT_FIELD]: '' }), deps)).status).toBe(201);
  });

  it('refuses a visitor who has sent too many', async () => {
    const { github, deps } = dependencies({ allowVisitor: () => false });

    expect((await answer(post(suggestion), deps)).status).toBe(429);
    expect(github.proposals).toEqual([]);
  });

  it('says so when no GitHub token is configured', async () => {
    const { deps } = dependencies({ github: null });

    expect((await answer(post(suggestion), deps)).status).toBe(503);
  });

  it('refuses new suggestions while too many are waiting for review', async () => {
    const waiting = Array.from(
      { length: MAX_OPEN_SUGGESTIONS },
      (_, index) => `suggestion/thinker-someone-${index}`,
    );
    const { deps } = dependencies({ github: fakeGitHub(waiting) });

    expect((await answer(post(suggestion), deps)).status).toBe(503);
  });

  it('passes on why a suggestion was refused', async () => {
    const { deps } = dependencies();
    const recorded = { ...suggestion, relation: { ...suggestion.relation, target: 'gorgias' } };

    expect(await answer(post(recorded), deps)).toEqual({
      status: 409,
      body: { ok: false, error: 'The map already records this relation.' },
    });
  });

  it('answers with a plain message when GitHub fails', async () => {
    const github = fakeGitHub();
    github.proposeFile = () => Promise.reject(new GitHubError('open a pull request', 500));
    const { deps } = dependencies({ github });

    expect(await answer(post(suggestion), deps)).toEqual({
      status: 502,
      body: { ok: false, error: 'GitHub did not accept the suggestion. Please try again later.' },
    });
  });
});
