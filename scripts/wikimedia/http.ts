/**
 * HTTP for Wikimedia sites (Wikidata, Commons), following their rules for
 * automated clients: identify yourself with a User-Agent, go one request at a
 * time, and back off when told to (HTTP 429 with Retry-After).
 * https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy
 */

/**
 * Wikimedia asks for a contact (a URL or email) in the User-Agent and may
 * throttle clients without one. Set WIKIMEDIA_USER_AGENT to add yours, e.g.
 * "philosomap-importer/0.1 (https://example.org/you)".
 */
const DEFAULT_USER_AGENT = 'philosomap-importer/0.1';

const MAX_ATTEMPTS = 4;
const TIMEOUT_MS = 30_000;
const MAX_RETRY_WAIT_MS = 60_000;
const FIRST_BACKOFF_MS = 2_000;

export interface HttpOptions {
  fetch?: typeof fetch;
  sleep?: (milliseconds: number) => Promise<void>;
  userAgent?: string;
}

export class HttpError extends Error {
  readonly url: string;
  readonly status: number;

  constructor(url: string, status: number) {
    super(`GET ${url} failed with HTTP ${status}`);
    this.name = 'HttpError';
    this.url = url;
    this.status = status;
  }
}

/** GETs a URL, retrying rate limits and server errors with back-off. Throws HttpError otherwise. */
export async function get(url: string, options: HttpOptions = {}): Promise<Response> {
  const fetchImpl = options.fetch ?? fetch;
  const sleep =
    options.sleep ?? ((milliseconds) => new Promise((done) => setTimeout(done, milliseconds)));
  const userAgent = options.userAgent ?? process.env.WIKIMEDIA_USER_AGENT ?? DEFAULT_USER_AGENT;

  for (let attempt = 1; ; attempt++) {
    const response = await fetchImpl(url, {
      headers: { 'User-Agent': userAgent, 'Api-User-Agent': userAgent },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) return response;
    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt === MAX_ATTEMPTS) throw new HttpError(url, response.status);
    await sleep(retryDelay(response, attempt));
  }
}

export async function getJson(url: string, options: HttpOptions = {}): Promise<unknown> {
  return (await get(url, options)).json();
}

/** Retry-After in seconds when given (capped), else exponential back-off. */
function retryDelay(response: Response, attempt: number): number {
  const retryAfter = Number(response.headers.get('Retry-After'));
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, MAX_RETRY_WAIT_MS);
  }
  return FIRST_BACKOFF_MS * 2 ** (attempt - 1);
}
