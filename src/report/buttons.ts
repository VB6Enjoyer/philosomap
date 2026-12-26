/**
 * Makes the report buttons of the text pages work. A button's `data-report` is
 * the kind of report; src/namedEntry.ts finds the entry it is about.
 */
import { entryAround } from '../namedEntry.ts';
import { openReportDialog } from './dialog.ts';
import { REPORT_TITLES, type ReportKind, type ReportSubject } from './report.ts';

/** What clicking `target` reports, or null when it is no report button. */
export function reportSubject(target: Element): ReportSubject | null {
  const kind = target.closest<HTMLElement>('[data-report]')?.dataset.report;
  if (kind === undefined || !isReportKind(kind)) return null;
  return { kind, entry: entryAround(target) };
}

export function enableReportButtons(): void {
  document.addEventListener('click', ({ target }) => {
    const subject = target instanceof Element ? reportSubject(target) : null;
    if (subject) openReportDialog(subject);
  });
}

function isReportKind(value: string): value is ReportKind {
  return Object.hasOwn(REPORT_TITLES, value);
}
