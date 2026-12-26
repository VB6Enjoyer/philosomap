import { describe, expect, it } from 'vitest';
import { REPORT_KINDS, reportSchema } from '../../server/suggest/request.ts';
import { FORM_LIMITS } from '../suggest/form.ts';
import { REPORT_TITLES, buildReport, newIssueUrl, type ReportSubject } from './report.ts';

const PLATO: ReportSubject = {
  kind: 'problem',
  entry: { kind: 'thinker', id: 'plato', name: 'Plato' },
};
const SITE: ReportSubject = { kind: 'bug', entry: null };

describe('buildReport', () => {
  it('builds what the endpoint accepts, for every kind of report', () => {
    for (const kind of REPORT_KINDS) {
      const report = buildReport(
        { ...PLATO, kind },
        { message: ' Wrong date. ', credit: 'Ana', seen: { page: '/', browser: 'Firefox' } },
      );
      expect(reportSchema.safeParse(report).error).toBeUndefined();
      expect(report).toMatchObject({ report: kind, message: 'Wrong date.' });
    }
  });

  it('leaves out the entry, the name and where it was seen when there is none', () => {
    expect(buildReport(SITE, { message: 'Blank.', credit: ' ', seen: null })).toEqual({
      suggestion: 'report',
      report: 'bug',
      message: 'Blank.',
    });
  });

  it('shortens an address or browser too long for the endpoint', () => {
    const seen = { page: `/${'a'.repeat(900)}`, browser: 'b'.repeat(900) };
    const report = buildReport(SITE, { message: 'Blank.', credit: '', seen });
    expect(report?.seen?.page).toHaveLength(FORM_LIMITS.page);
    expect(reportSchema.safeParse(report).success).toBe(true);
  });

  it('builds nothing from an empty message', () => {
    expect(buildReport(SITE, { message: ' \n', credit: '', seen: null })).toBeNull();
  });
});

describe('newIssueUrl', () => {
  it('fills in GitHub’s form with the entry and the message', () => {
    const { searchParams } = new URL(newIssueUrl(PLATO, 'Born & raised in Athens'));
    expect(searchParams.get('title')).toBe(`${REPORT_TITLES.problem}: Plato`);
    expect(searchParams.get('body')).toBe('About: thinker `plato`\n\nBorn & raised in Athens');
  });

  it('asks to paste a message too long for an address, rather than cutting it', () => {
    const url = newIssueUrl(PLATO, '道'.repeat(FORM_LIMITS.message));
    expect(url.length).toBeLessThan(8000);
    expect(new URL(url).searchParams.get('body')).toContain('Please paste your text here');
  });
});
