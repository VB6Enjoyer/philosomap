/** A GitHub stand-in for tests: files come from this checkout's own data/. */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { FileProposal, GitHubClient, IssueDraft, PullRequest } from './github.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');

export interface FakeGitHub extends GitHubClient {
  proposals: FileProposal[];
  issues: IssueDraft[];
}

export function fakeGitHub(openHeads: string[] = []): FakeGitHub {
  const proposals: FileProposal[] = [];
  const issues: IssueDraft[] = [];
  return {
    proposals,
    issues,
    async readFile(filePath) {
      try {
        return { text: await readFile(path.join(ROOT, filePath), 'utf8'), sha: `sha:${filePath}` };
      } catch {
        return null;
      }
    },
    async openPullHeads() {
      return openHeads;
    },
    async proposeFile(proposal): Promise<PullRequest> {
      proposals.push(proposal);
      return {
        number: proposals.length,
        url: `https://github.com/example/pull/${proposals.length}`,
      };
    },
    async openIssueCount() {
      return issues.length;
    },
    async openIssue(issue) {
      issues.push(issue);
      return { url: `https://github.com/example/issues/${issues.length}` };
    },
  };
}
