/**
 * What a reader can report about the site or one of its entries, and the same
 * report as a new issue on GitHub, for when the site cannot send it.
 */
import type { Report } from '../../server/suggest/request.ts';
import { FORM_LIMITS } from '../suggest/form.ts';
import type { Selection } from '../route.ts';

export type ReportKind = Report['report'];

/** The entry a report is about. */
export interface ReportedEntry extends Selection {
  name: string;
}

export interface ReportSubject {
  kind: ReportKind;
  /** Null for the site as a whole. */
  entry: ReportedEntry | null;
}

export interface ReportDraft {
  message: string;
  credit: string;
  /** Where the bug was seen, or null when the reader would rather not say. */
  seen: Report['seen'] | null;
}

export const REPORT_TITLES: Record<ReportKind, string> = {
  bug: 'Report a bug',
  problem: 'Report a problem',
  addition: 'Suggest an addition',
};

const NEW_ISSUE_URL = 'https://github.com/VB6Enjoyer/philosomap/issues/new';
/** Longer addresses are refused by some browsers and by GitHub. */
const MAX_URL_CHARS = 8000;
const TOO_LONG_NOTE = '(Please paste your text here: it is too long for a link.)';

/** The request the endpoint takes, or null while there is no message. */
export function buildReport(
  { kind, entry }: ReportSubject,
  { message, credit, seen }: ReportDraft,
): Report | null {
  if (message.trim() === '') return null;
  return {
    suggestion: 'report',
    report: kind,
    ...(entry && { about: { kind: entry.kind, id: entry.id } }),
    message: message.trim(),
    ...(seen && {
      seen: {
        page: seen.page.slice(0, FORM_LIMITS.page),
        browser: seen.browser.slice(0, FORM_LIMITS.browser),
      },
    }),
    ...(credit.trim() && { credit: credit.trim() }),
  };
}

/** GitHub's form for a new issue, with the report filled in; sending it needs an account. */
export function newIssueUrl({ kind, entry }: ReportSubject, message: string): string {
  const title = `${REPORT_TITLES[kind]}${entry ? `: ${entry.name}` : ''}`;
  const about = entry ? `About: ${entry.kind} \`${entry.id}\`\n\n` : '';
  const urlWith = (body: string) =>
    `${NEW_ISSUE_URL}?${new URLSearchParams({ title, body: about + body })}`;
  const full = urlWith(message.trim());
  return full.length <= MAX_URL_CHARS ? full : urlWith(TOO_LONG_NOTE);
}
