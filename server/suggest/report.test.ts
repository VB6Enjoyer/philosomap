import { afterEach, describe, expect, it, vi } from 'vitest';
import { GitHubError } from './github.ts';
import { MAX_OPEN_REPORTS, REPORT_LABEL, fileReport } from './report.ts';
import { reportSchema } from './request.ts';
import { fakeGitHub } from './testing.ts';

const SITE = 'https://philosomap.example';

async function filed(fields: Record<string, unknown>) {
  const github = fakeGitHub();
  const report = reportSchema.parse({
    suggestion: 'report',
    report: 'bug',
    message: 'It broke.',
    ...fields,
  });
  await fileReport(report, { github, site: SITE });
  return github.issues[0]!;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('fileReport', () => {
  it('names the entry in the title and links to its page and file', async () => {
    const issue = await filed({
      report: 'problem',
      about: { kind: 'thinker', id: 'plato' },
      message: 'He was not born in 1428.',
    });
    expect(issue.title).toBe('Problem in Plato: He was not born in 1428.');
    expect(issue.body).toContain(
      '[Plato](https://philosomap.example/thinkers/plato/) (`data/thinkers/plato.yaml`)',
    );
    expect(issue.labels).toEqual([REPORT_LABEL, 'data']);
  });

  it('sets a citation check apart from other reports', async () => {
    const issue = await filed({
      report: 'check',
      about: { kind: 'thinker', id: 'plato' },
      message: 'Phaedo 59b says so.',
    });
    expect(issue.title).toBe('Citation check in Plato: Phaedo 59b says so.');
    expect(issue.labels).toEqual([REPORT_LABEL, 'data', 'citation-check']);
  });

  it('keeps a reader’s Markdown from closing the block it is quoted in', async () => {
    const { body } = await filed({ message: 'Look:\n````\n@someone ![x](https://e.example/x)' });
    expect(body).toContain('`````text\nLook:\n````\n@someone ![x](https://e.example/x)\n`````');
  });

  it('wraps long lines and shortens the title at a word', async () => {
    const { title, body } = await filed({ message: 'word '.repeat(60) });
    expect(title).toMatch(/^Bug: (word )+word…$/);
    expect(Math.max(...body.split('\n').map((line) => line.length))).toBeLessThanOrEqual(90);
  });

  it('says where a bug was seen and who sent it, when told', async () => {
    const { body } = await filed({
      seen: { page: '/#/thinker/plato', browser: 'Firefox 140, 390×844' },
      credit: 'Ana',
    });
    expect(body).toContain('/#/thinker/plato\nFirefox 140, 390×844');
    expect(body).toContain('**Sent by:** Ana');
  });

  it('refuses a report about an entry that does not exist', async () => {
    await expect(filed({ about: { kind: 'school', id: 'nobody' } })).rejects.toMatchObject({
      status: 404,
    });
  });

  it('refuses new reports while too many are open', async () => {
    const github = fakeGitHub();
    github.openIssueCount = async () => MAX_OPEN_REPORTS;
    const report = reportSchema.parse({ suggestion: 'report', report: 'bug', message: 'x' });
    await expect(fileReport(report, { github, site: SITE })).rejects.toMatchObject({ status: 503 });
    expect(github.issues).toEqual([]);
  });

  it('says so when GitHub refuses the issue', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const github = fakeGitHub();
    github.openIssue = () => Promise.reject(new GitHubError('open an issue', 403));
    const report = reportSchema.parse({ suggestion: 'report', report: 'bug', message: 'x' });
    await expect(fileReport(report, { github, site: SITE })).rejects.toMatchObject({
      status: 502,
      message: 'GitHub did not accept the report.',
    });
  });
});

describe('reportSchema', () => {
  it('keeps line breaks, but no control characters or runs of blank lines', () => {
    const { message } = reportSchema.parse({
      suggestion: 'report',
      report: 'bug',
      message: ' One\r\ntwo\u0007\n\n\n\nthree ',
    });
    expect(message).toBe('One\ntwo \n\nthree');
  });

  it('refuses an empty message', () => {
    const empty = { suggestion: 'report', report: 'bug', message: ' \n ' };
    expect(reportSchema.safeParse(empty).success).toBe(false);
  });

  it('refuses an entry that is not an ID, which would name another file', () => {
    const about = { kind: 'thinker', id: '../eras' };
    const report = { suggestion: 'report', report: 'bug', message: 'x', about };
    expect(reportSchema.safeParse(report).success).toBe(false);
  });
});
