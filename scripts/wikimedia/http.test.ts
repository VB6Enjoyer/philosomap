import { describe, expect, it, vi } from 'vitest';
import { get, HttpError } from './http.ts';

const ok = () => new Response('{}', { status: 200 });
const tooMany = (retryAfter?: string) =>
  new Response('slow down', {
    status: 429,
    headers: retryAfter ? { 'Retry-After': retryAfter } : {},
  });

describe('get', () => {
  it('sends the User-Agent Wikimedia asks for', async () => {
    const fetchMock = vi.fn(async () => ok());

    await get('https://www.wikidata.org/x', { fetch: fetchMock, userAgent: 'test-agent/1' });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://www.wikidata.org/x',
      expect.objectContaining({
        headers: expect.objectContaining({ 'User-Agent': 'test-agent/1' }),
      }),
    );
  });

  it('waits as long as Retry-After says, then retries', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(tooMany('3')).mockResolvedValueOnce(ok());
    const sleep = vi.fn(async () => {});

    const response = await get('https://www.wikidata.org/x', { fetch: fetchMock, sleep });

    expect(response.status).toBe(200);
    expect(sleep).toHaveBeenCalledWith(3000);
  });

  it('backs off exponentially without Retry-After', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(ok());
    const sleep = vi.fn(async () => {});

    await get('https://www.wikidata.org/x', { fetch: fetchMock, sleep });

    expect(sleep.mock.calls).toEqual([[2000], [4000]]);
  });

  it('gives up after a few attempts', async () => {
    const fetchMock = vi.fn(async () => tooMany('1'));

    await expect(
      get('https://www.wikidata.org/x', { fetch: fetchMock, sleep: async () => {} }),
    ).rejects.toThrow(HttpError);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('does not retry a missing page', async () => {
    const fetchMock = vi.fn(async () => new Response('', { status: 404 }));

    await expect(get('https://www.wikidata.org/x', { fetch: fetchMock })).rejects.toMatchObject({
      status: 404,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
