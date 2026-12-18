/**
 * Vercel function behind the suggestion form: POST /api/suggest. Opens a pull
 * request on GitHub for each accepted suggestion, using the fine-grained token
 * in SUGGESTIONS_GITHUB_TOKEN (see CONTRIBUTING.md, "Suggestions from readers").
 * Without the token it answers that suggestions are not set up.
 */
import { randomBytes } from 'node:crypto';
import { createGitHubClient } from '../server/suggest/github.ts';
import { handleSuggestion, type SuggestionDependencies } from '../server/suggest/handle.ts';
import { createRateLimiter } from '../server/suggest/rateLimit.ts';

const REPOSITORY = { owner: 'VB6Enjoyer', name: 'philosomap', base: 'main' };
const SUGGESTIONS_PER_VISITOR = 5;
const HOUR_MS = 60 * 60 * 1000;
const SUFFIX_BYTES = 3;

const allowVisitor = createRateLimiter({ limit: SUGGESTIONS_PER_VISITOR, windowMs: HOUR_MS });

function dependencies(): SuggestionDependencies {
  const token = process.env.SUGGESTIONS_GITHUB_TOKEN;
  return {
    github: token ? createGitHubClient(REPOSITORY, token) : null,
    allowVisitor,
    today: () => new Date().toISOString().slice(0, 10),
    uniqueSuffix: () => randomBytes(SUFFIX_BYTES).toString('hex'),
  };
}

export function POST(request: Request): Promise<Response> {
  return handleSuggestion(request, dependencies());
}

/** Answers that suggestions are sent with POST, so a visit to the address explains itself. */
export function GET(request: Request): Promise<Response> {
  return handleSuggestion(request, dependencies());
}
