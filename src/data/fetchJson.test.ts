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

  it('reports the share received after each piece', async () => {
    respondWith(new Response(streamOf([encode('{"eras"'), encode(':[]}   ')])));
    const shares: number[] = [];

    await fetchJson('/graph.json', {
      expectedBytes: 14,
      onProgress: (share) => shares.push(share),
    });

    expect(shares).toEqual([0.5, 1]);
  });

  it('never reports more than the whole file', async () => {
    respondWith(new Response('{"eras":[]}'));
    const shares: number[] = [];

    await fetchJson('/graph.json', { expectedBytes: 2, onProgress: (share) => shares.push(share) });

    expect(shares).toEqual([1]);
  });

  it('keeps a letter whose bytes arrive in two pieces', async () => {
    const bytes = encode('{"name":"Žižek"}');
    const middleOfFirstLetter = 10;
    respondWith(
      new Response(
        streamOf([bytes.slice(0, middleOfFirstLetter), bytes.slice(middleOfFirstLetter)]),
      ),
    );

    await expect(
      fetchJson('/graph.json', { expectedBytes: bytes.length, onProgress: () => {} }),
    ).resolves.toEqual({ name: 'Žižek' });
  });

  it('returns the body without reporting when the size is not known', async () => {
    respondWith(new Response('{"eras":[]}'));
    const onProgress = vi.fn();

    await expect(fetchJson('/graph.json', { expectedBytes: 0, onProgress })).resolves.toEqual({
      eras: [],
    });
    expect(onProgress).not.toHaveBeenCalled();
  });
});

function encode(text: string): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(text);
}

function streamOf(pieces: Uint8Array<ArrayBuffer>[]): ReadableStream<Uint8Array<ArrayBuffer>> {
  return new ReadableStream({
    start(controller) {
      for (const piece of pieces) controller.enqueue(piece);
      controller.close();
    },
  });
}
