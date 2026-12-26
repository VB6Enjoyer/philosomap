/**
 * Makes the report buttons of the text pages work. A button's `data-report` is
 * the kind of report; the entry it is about is on the nearest `data-entry`,
 * such as `thinker/plato`, with its name in `data-entry-name`.
 */
import { parseHash } from '../route.ts';
import { openReportDialog } from './dialog.ts';
import { REPORT_TITLES, type ReportKind, type ReportSubject } from './report.ts';

/** What clicking `target` reports, or null when it is no report button. */
export function reportSubject(target: Element): ReportSubject | null {
  const kind = target.closest<HTMLElement>('[data-report]')?.dataset.report;
  if (kind === undefined || !isReportKind(kind)) return null;
  const { entry, entryName } = target.closest<HTMLElement>('[data-entry]')?.dataset ?? {};
  const selection = entry ? parseHash(`#/${entry}`) : null;
  return { kind, entry: selection && { ...selection, name: entryName ?? selection.id } };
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
