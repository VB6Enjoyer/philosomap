import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchJson } from './fetchJson.ts';

function respondWith(response: Response) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
}

describe('fetchJson', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns the parsed body', async () => {
    respondWith(new Response('{"eras":[]}', { status: 200 }));

    await expect(fetchJson('/graph.json')).resolves.toEqual({ eras: [] });
  });

  it('fails with the file and the HTTP status when the server refuses', async () => {
    respondWith(new Response('Not found', { status: 404 }));

    await expect(fetchJson('/details.json')).rejects.toThrow('details.json: HTTP 404');
  });
});
