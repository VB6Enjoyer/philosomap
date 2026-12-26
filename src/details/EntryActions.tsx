import { openCitationDialog } from '../cite/dialog.ts';
import { FavoriteButton } from '../favorites/FavoriteButton.tsx';
import { openReportDialog } from '../report/dialog.ts';
import type { NamedEntry } from '../namedEntry.ts';
import type { ReportKind } from '../report/report.ts';
import { REPORT_TITLES } from '../report/report.ts';

const ENTRY_REPORTS: readonly ReportKind[] = ['addition', 'problem'];

/** What a reader can do with an entry, under its name so it is found without scrolling. */
export function EntryActions({ kind, id, name }: NamedEntry) {
  return (
    <div className="entry-actions">
      <FavoriteButton id={id} />
      <button
        type="button"
        className="link-button"
        aria-haspopup="dialog"
        onClick={() => openCitationDialog({ kind, id, name })}
      >
        Cite
      </button>
      {ENTRY_REPORTS.map((report) => (
        <button
          key={report}
          type="button"
          className="link-button"
          aria-haspopup="dialog"
          onClick={() => openReportDialog({ kind: report, entry: { kind, id, name } })}
        >
          {REPORT_TITLES[report]}
        </button>
      ))}
    </div>
  );
}
