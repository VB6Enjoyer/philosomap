/** Sends a suggestion to the endpoint in `api/suggest.ts` and reads its answer. */
import type { Suggestion } from '../../server/suggest/request.ts';

export const SUGGEST_ENDPOINT = '/api/suggest';

/**
 * The endpoint's answer: the pull request opened (its URL is null when the
 * endpoint quietly drops a bot's request), or a message to show the reader.
 */
export type SendResult = { ok: true; url: string | null } | { ok: false; error: string };

const UNAVAILABLE =
  'The suggestion service is not available here. Please try again on the published site.';
const NETWORK_FAILURE = 'The suggestion could not be sent. Check your connection and try again.';

/**
 * Posts the suggestion. `honeypot` is the hidden field's value, sent as the
 * endpoint's `website` field so it can turn away bots that fill it in.
 */
export async function sendSuggestion(
  suggestion: Suggestion,
  honeypot: string,
  fetchImpl: typeof fetch = fetch,
): Promise<SendResult> {
  let response: Response;
  try {
    response = await fetchImpl(SUGGEST_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...suggestion, website: honeypot }),
    });
  } catch {
    return { ok: false, error: NETWORK_FAILURE };
  }
  const answer = await readAnswer(response);
  if (answer) return answer;
  return { ok: false, error: response.status === 404 ? UNAVAILABLE : NETWORK_FAILURE };
}

/** The endpoint's JSON answer, or null when the response is not one (a static host's 404 page). */
async function readAnswer(response: Response): Promise<SendResult | null> {
  if (!response.headers.get('content-type')?.includes('application/json')) return null;
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return null;
  }
  if (typeof body !== 'object' || body === null) return null;
  const { ok, url, error } = body as Record<string, unknown>;
  if (ok === true && (typeof url === 'string' || url === null)) return { ok: true, url };
  if (ok === false && typeof error === 'string') return { ok: false, error };
  return null;
}
