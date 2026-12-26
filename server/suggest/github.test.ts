import { afterEach, describe, expect, it, vi } from 'vitest';
import { GitHubError, createGitHubClient, type FileProposal } from './github.ts';

const repository = { owner: 'someone', name: 'philosomap', base: 'main' };
const REPO = 'https://api.github.com/repos/someone/philosomap';

interface Call {
  method: string;
  url: string;
  body?: Record<string, unknown>;
  authorization: string | null;
}

/** A fetch that answers from `routes` ("METHOD url" → status and JSON) and records each call. */
function fakeFetch(routes: Record<string, [number, unknown?]>) {
  const calls: Call[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    calls.push({
      method,
      url,
      authorization: new Headers(init?.headers).get('authorization'),
      ...(typeof init?.body === 'string' && { body: JSON.parse(init.body) }),
    });
    const [status, json] = routes[`${method} ${url}`] ?? [404, { message: 'Not Found' }];
    return Response.json(json ?? {}, { status });
  }) as typeof fetch;
  return { calls, fetchImpl };
}

const proposal: FileProposal = {
  branch: 'suggestion/relation-plato-k1',
  path: 'data/thinkers/plato.yaml',
  text: 'id: plato\n',
  replacing: 'old-sha',
  commitMessage: 'feat(data): suggest a relation',
  title: 'feat(data): suggest a relation',
  body: 'A reader suggested this.',
  labels: ['suggestion'],
};

const proposalRoutes: Record<string, [number, unknown?]> = {
  [`GET ${REPO}/git/ref/heads/main`]: [200, { object: { sha: 'base-sha' } }],
  [`POST ${REPO}/git/refs`]: [201],
  [`PUT ${REPO}/contents/data/thinkers/plato.yaml`]: [200],
  [`POST ${REPO}/pulls`]: [
    201,
    { number: 7, html_url: 'https://github.com/someone/philosomap/pull/7' },
  ],
  [`POST ${REPO}/issues/7/labels`]: [200, []],
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createGitHubClient', () => {
  it('reads a file from the base branch, decoding its text', async () => {
    const { fetchImpl, calls } = fakeFetch({
      [`GET ${REPO}/contents/data/eras.yaml?ref=main`]: [
        200,
        { content: Buffer.from('- id: ancient\n').toString('base64'), sha: 'abc' },
      ],
    });

    const file = await createGitHubClient(repository, 'token', fetchImpl).readFile(
      'data/eras.yaml',
    );

    expect(file).toEqual({ text: '- id: ancient\n', sha: 'abc' });
    expect(calls[0]?.authorization).toBe('Bearer token');
  });

  it('reads a missing file as null', async () => {
    const { fetchImpl } = fakeFetch({});

    expect(
      await createGitHubClient(repository, 'token', fetchImpl).readFile('nope.yaml'),
    ).toBeNull();
  });

  it('proposes a file on a new branch from the base and opens a labelled pull request', async () => {
    const { fetchImpl, calls } = fakeFetch(proposalRoutes);

    const pull = await createGitHubClient(repository, 'token', fetchImpl).proposeFile(proposal);

    expect(pull).toEqual({ number: 7, url: 'https://github.com/someone/philosomap/pull/7' });
    expect(calls.map((call) => `${call.method} ${call.url.replace(REPO, '')}`)).toEqual([
      'GET /git/ref/heads/main',
      'POST /git/refs',
      'PUT /contents/data/thinkers/plato.yaml',
      'POST /pulls',
      'POST /issues/7/labels',
    ]);
    expect(calls[1]?.body).toEqual({
      ref: 'refs/heads/suggestion/relation-plato-k1',
      sha: 'base-sha',
    });
    expect(calls[2]?.body).toMatchObject({
      branch: 'suggestion/relation-plato-k1',
      sha: 'old-sha',
      content: Buffer.from('id: plato\n').toString('base64'),
    });
    expect(calls[3]?.body).toMatchObject({ head: 'suggestion/relation-plato-k1', base: 'main' });
  });

  it('still answers with the pull request when labelling it fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { fetchImpl } = fakeFetch({ ...proposalRoutes, [`POST ${REPO}/issues/7/labels`]: [403] });

    const pull = await createGitHubClient(repository, 'token', fetchImpl).proposeFile(proposal);

    expect(pull.number).toBe(7);
  });

  it('deletes the new branch when the commit fails, and reports the failure', async () => {
    const { fetchImpl, calls } = fakeFetch({
      ...proposalRoutes,
      [`PUT ${REPO}/contents/data/thinkers/plato.yaml`]: [409],
    });

    await expect(
      createGitHubClient(repository, 'token', fetchImpl).proposeFile(proposal),
    ).rejects.toBeInstanceOf(GitHubError);
    expect(calls.at(-1)).toMatchObject({
      method: 'DELETE',
      url: `${REPO}/git/refs/heads/suggestion/relation-plato-k1`,
    });
  });

  it('lists the head branches of open pull requests', async () => {
    const { fetchImpl } = fakeFetch({
      [`GET ${REPO}/pulls?state=open&per_page=100`]: [200, [{ head: { ref: 'suggestion/a' } }]],
    });

    expect(await createGitHubClient(repository, 'token', fetchImpl).openPullHeads()).toEqual([
      'suggestion/a',
    ]);
  });

  it('opens an issue and returns its address', async () => {
    const url = 'https://github.com/someone/philosomap/issues/8';
    const { fetchImpl, calls } = fakeFetch({ [`POST ${REPO}/issues`]: [201, { html_url: url }] });
    const issue = { title: 'Bug: blank', body: 'It is blank.', labels: ['bug'] };

    const client = createGitHubClient(repository, 'token', fetchImpl);

    expect(await client.openIssue(issue)).toEqual({ url });
    expect(calls[0]?.body).toEqual(issue);
  });

  it('counts the open issues with a label', async () => {
    const { fetchImpl } = fakeFetch({
      [`GET ${REPO}/issues?state=open&per_page=100&labels=reader-report`]: [200, [{}, {}]],
    });
    const client = createGitHubClient(repository, 'token', fetchImpl);

    expect(await client.openIssueCount('reader-report')).toBe(2);
  });
});
