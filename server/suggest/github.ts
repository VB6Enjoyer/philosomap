/**
 * The few GitHub REST calls a suggestion needs, over plain fetch. The token is
 * a fine-grained token limited to this repository (see CONTRIBUTING.md).
 */
const API = 'https://api.github.com';
const API_VERSION = '2022-11-28';

export interface Repository {
  owner: string;
  name: string;
  /** The branch suggestions are based on and merged into. */
  base: string;
}

export interface RepositoryFile {
  text: string;
  /** Blob SHA, needed to update the file. */
  sha: string;
}

export interface PullRequest {
  number: number;
  url: string;
}

export class GitHubError extends Error {
  readonly status: number;

  constructor(what: string, status: number) {
    super(`GitHub ${what} failed with HTTP ${status}`);
    this.name = 'GitHubError';
    this.status = status;
  }
}

export interface GitHubClient {
  /** The file on the base branch, or null if there is none. */
  readFile(path: string): Promise<RepositoryFile | null>;
  /** Head branch names of the open pull requests. */
  openPullHeads(): Promise<string[]>;
  /** Commits one file on a new branch from the base and opens a pull request for it. */
  proposeFile(proposal: FileProposal): Promise<PullRequest>;
  /** How many issues with this label are open, counting no further than one page of them. */
  openIssueCount(label: string): Promise<number>;
  /** Opens an issue. The token needs "Issues" set to read and write. */
  openIssue(issue: IssueDraft): Promise<{ url: string }>;
}

export interface IssueDraft {
  title: string;
  body: string;
  labels: string[];
}

export interface FileProposal {
  branch: string;
  path: string;
  text: string;
  /** The SHA of the file being replaced; absent for a new file. */
  replacing?: string;
  commitMessage: string;
  title: string;
  body: string;
  labels: string[];
}

export function createGitHubClient(
  repository: Repository,
  token: string,
  fetchImpl: typeof fetch = fetch,
): GitHubClient {
  const repoPath = `/repos/${repository.owner}/${repository.name}`;

  async function call(method: string, path: string, body?: unknown): Promise<Response> {
    return fetchImpl(`${API}${path}`, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'x-github-api-version': API_VERSION,
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  }

  async function json<T>(what: string, method: string, path: string, body?: unknown): Promise<T> {
    const response = await call(method, path, body);
    if (!response.ok) throw new GitHubError(what, response.status);
    return (await response.json()) as T;
  }

  return {
    async readFile(path) {
      const response = await call(
        'GET',
        `${repoPath}/contents/${path}?ref=${encodeURIComponent(repository.base)}`,
      );
      if (response.status === 404) return null;
      if (!response.ok) throw new GitHubError(`read ${path}`, response.status);
      const file = (await response.json()) as { content: string; sha: string };
      return { text: Buffer.from(file.content, 'base64').toString('utf8'), sha: file.sha };
    },

    async openPullHeads() {
      const pulls = await json<{ head: { ref: string } }[]>(
        'list pull requests',
        'GET',
        `${repoPath}/pulls?state=open&per_page=100`,
      );
      return pulls.map((pull) => pull.head.ref);
    },

    async proposeFile(proposal) {
      const base = await json<{ object: { sha: string } }>(
        'read the base branch',
        'GET',
        `${repoPath}/git/ref/heads/${encodeURIComponent(repository.base)}`,
      );
      await json('create a branch', 'POST', `${repoPath}/git/refs`, {
        ref: `refs/heads/${proposal.branch}`,
        sha: base.object.sha,
      });
      try {
        await json('commit the file', 'PUT', `${repoPath}/contents/${proposal.path}`, {
          message: proposal.commitMessage,
          content: Buffer.from(proposal.text, 'utf8').toString('base64'),
          branch: proposal.branch,
          ...(proposal.replacing && { sha: proposal.replacing }),
        });
        const pull = await json<{ number: number; html_url: string }>(
          'open a pull request',
          'POST',
          `${repoPath}/pulls`,
          {
            title: proposal.title,
            head: proposal.branch,
            base: repository.base,
            body: proposal.body,
            maintainer_can_modify: true,
          },
        );
        // A missing label is no reason to fail a suggestion that is already open.
        await json('label the pull request', 'POST', `${repoPath}/issues/${pull.number}/labels`, {
          labels: proposal.labels,
        }).catch((error: unknown) => console.warn(error));
        return { number: pull.number, url: pull.html_url };
      } catch (error) {
        // Leave no stray branch behind when the commit or the pull request fails.
        await call('DELETE', `${repoPath}/git/refs/heads/${proposal.branch}`).catch(
          () => undefined,
        );
        throw error;
      }
    },

    async openIssueCount(label) {
      const issues = await json<unknown[]>(
        'list issues',
        'GET',
        `${repoPath}/issues?state=open&per_page=100&labels=${encodeURIComponent(label)}`,
      );
      return issues.length;
    },

    async openIssue(issue) {
      const opened = await json<{ html_url: string }>(
        'open an issue',
        'POST',
        `${repoPath}/issues`,
        issue,
      );
      return { url: opened.html_url };
    },
  };
}
