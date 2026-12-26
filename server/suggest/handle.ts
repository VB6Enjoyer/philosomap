/**
 * The suggestion endpoint: checks a request from the form and, if it passes,
 * opens a pull request proposing it, or an issue for a report. Every answer is JSON, `{ ok: true, url }`
 * or `{ ok: false, error }`, with an error a reader can act on.
 */
import { GitHubError, type GitHubClient } from './github.ts';
import { SUGGESTION_BRANCH_PREFIX, SuggestionError, proposeSuggestion } from './proposal.ts';
import { fileReport } from './report.ts';
import { suggestionSchema } from './request.ts';

/** Far more than the longest honest suggestion; anything bigger is refused unread. */
export const MAX_BODY_CHARS = 16_000;
/** Past this many suggestions waiting for review, new ones are refused until some are handled. */
export const MAX_OPEN_SUGGESTIONS = 20;
/**
 * A field the form hides from people. Bots that fill in every field fill it in
 * too; they are told their suggestion was received, and nothing is sent.
 */
export const HONEYPOT_FIELD = 'website';

export interface SuggestionDependencies {
  /** Null when no GitHub token is configured. */
  github: GitHubClient | null;
  /** Whether this visitor may send another suggestion now. */
  allowVisitor: (visitor: string) => boolean;
  /** ISO date of today. */
  today: () => string;
  /** A short random string that makes each branch name unique. */
  uniqueSuffix: () => string;
}

export async function handleSuggestion(
  request: Request,
  dependencies: SuggestionDependencies,
): Promise<Response> {
  try {
    return await respond(request, dependencies);
  } catch (error) {
    if (error instanceof SuggestionError) return failure(error.status, error.message);
    console.error(error);
    if (error instanceof GitHubError) {
      return failure(502, 'GitHub did not accept the suggestion. Please try again later.');
    }
    return failure(500, 'Something went wrong on our side. Please try again later.');
  }
}

async function respond(request: Request, dependencies: SuggestionDependencies): Promise<Response> {
  if (request.method !== 'POST') {
    return failure(405, 'Send suggestions with POST.', { allow: 'POST' });
  }
  if (!isSameOrigin(request)) return failure(403, 'Suggestions are accepted from this site only.');
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_CHARS) {
    return failure(413, 'The suggestion is too long.');
  }
  const body = await request.text();
  if (body.length > MAX_BODY_CHARS) return failure(413, 'The suggestion is too long.');

  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    return failure(400, 'The suggestion could not be read.');
  }
  if (typeof data !== 'object' || data === null) {
    return failure(400, 'The suggestion could not be read.');
  }
  const { [HONEYPOT_FIELD]: honeypot, ...fields } = data as Record<string, unknown>;
  if (typeof honeypot === 'string' && honeypot !== '') return success(202, null);

  const parsed = suggestionSchema.safeParse(fields);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.join('.') ?? '';
    return failure(400, `${where ? `${where}: ` : ''}${issue?.message ?? 'is not valid'}`);
  }

  if (!dependencies.allowVisitor(visitorOf(request))) {
    return failure(429, 'You have sent several of these already. Please try again in an hour.');
  }
  const { github } = dependencies;
  if (!github) return failure(503, 'This form is not set up on this copy of the site.');

  if (parsed.data.suggestion === 'report') {
    const issue = await fileReport(parsed.data, { github, site: new URL(request.url).origin });
    return success(201, issue.url);
  }

  const openHeads = await github.openPullHeads();
  const waiting = openHeads.filter((head) => head.startsWith(SUGGESTION_BRANCH_PREFIX)).length;
  if (waiting >= MAX_OPEN_SUGGESTIONS) {
    return failure(503, 'Many suggestions are waiting for review. Please try again in a few days.');
  }

  const proposal = await proposeSuggestion(parsed.data, {
    github,
    openHeads,
    today: dependencies.today(),
    suffix: dependencies.uniqueSuffix(),
  });
  const pull = await github.proposeFile(proposal);
  return success(201, pull.url);
}

/** Browsers send Origin with every POST; a request from another site's page is refused. */
function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

/** The visitor's address, as Vercel's edge reports it. */
function visitorOf(request: Request): string {
  return (
    request.headers.get('x-real-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown'
  );
}

function success(status: number, url: string | null): Response {
  return Response.json({ ok: true, url }, { status });
}

function failure(status: number, error: string, headers: Record<string, string> = {}): Response {
  return Response.json({ ok: false, error }, { status, headers });
}
