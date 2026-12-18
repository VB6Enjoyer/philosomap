import { describe, expect, it, vi } from 'vitest';
import type { Suggestion } from '../../server/suggest/request.ts';
import { SUGGEST_ENDPOINT, sendSuggestion } from './send.ts';

const SUGGESTION: Suggestion = {
  suggestion: 'relation',
  thinker: 'zeno-of-elea',
  relation: {
    type: 'studied_under',
    target: 'parmenides',
    confidence: 'documented',
    note: 'His student.',
    sources: ['Plato, Parmenides'],
  },
};

function answering(body: string, status: number, contentType = 'application/json') {
  return vi.fn<typeof fetch>(
    async () => new Response(body, { status, headers: { 'content-type': contentType } }),
  );
}

describe('sendSuggestion', () => {
  it('posts the suggestion as JSON with the hidden field', async () => {
    const fetchImpl = answering('{"ok":true,"url":"https://github.com/o/r/pull/1"}', 201);
    await sendSuggestion(SUGGESTION, '', fetchImpl);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe(SUGGEST_ENDPOINT);
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ ...SUGGESTION, website: '' });
  });

  it('returns the pull request the endpoint opened', async () => {
    const fetchImpl = answering('{"ok":true,"url":"https://github.com/o/r/pull/1"}', 201);
    expect(await sendSuggestion(SUGGESTION, '', fetchImpl)).toEqual({
      ok: true,
      url: 'https://github.com/o/r/pull/1',
    });
  });

  it('passes on the endpoint’s message when it refuses', async () => {
    const fetchImpl = answering('{"ok":false,"error":"That relation is already recorded."}', 409);
    expect(await sendSuggestion(SUGGESTION, '', fetchImpl)).toEqual({
      ok: false,
      error: 'That relation is already recorded.',
    });
  });

  it('says the service is not available where there is no endpoint', async () => {
    const fetchImpl = answering('<!doctype html>Not found', 404, 'text/html');
    const result = await sendSuggestion(SUGGESTION, '', fetchImpl);
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining('not available') });
  });

  it('says the suggestion could not be sent when the network fails', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => {
      throw new TypeError('Failed to fetch');
    });
    const result = await sendSuggestion(SUGGESTION, '', fetchImpl);
    expect(result).toMatchObject({
      ok: false,
      error: expect.stringContaining('could not be sent'),
    });
  });

  it('treats a JSON answer of the wrong shape as a failure', async () => {
    const fetchImpl = answering('{"hello":"world"}', 500);
    expect((await sendSuggestion(SUGGESTION, '', fetchImpl)).ok).toBe(false);
  });
});
