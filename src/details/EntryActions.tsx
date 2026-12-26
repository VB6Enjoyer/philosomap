import type { GraphIndex } from '../data/graphIndex.ts';
import { currentDisplay } from '../display/current.ts';
import { ListenButton } from '../listen/ListenButton.tsx';
import { mapLook } from '../map/look.ts';
import { openPictureDialog } from '../picture/dialog.ts';
import type { DetailsState } from './useDetails.ts';
import { openCitationDialog } from '../cite/dialog.ts';
import { FavoriteButton } from '../favorites/FavoriteButton.tsx';
import { openReportDialog } from '../report/dialog.ts';
import type { NamedEntry } from '../namedEntry.ts';
import type { ReportKind } from '../report/report.ts';
import { REPORT_TITLES } from '../report/report.ts';

const ENTRY_REPORTS: readonly ReportKind[] = ['addition', 'problem'];

interface EntryActionsProps extends NamedEntry {
  index: GraphIndex;
  details: DetailsState;
  /** Only thinkers can be compared. */
  onCompare?: () => void;
}

/** What a reader can do with an entry, under its name so it is found without scrolling. */
export function EntryActions({ index, details, kind, id, name, onCompare }: EntryActionsProps) {
  return (
    <div className="entry-actions">
      <FavoriteButton id={id} />
      <ListenButton entry={{ kind, id, name }} details={details} />
      {onCompare && (
        <button type="button" className="link-button" onClick={onCompare}>
          Compare
        </button>
      )}
      <button
        type="button"
        className="link-button"
        aria-haspopup="dialog"
        onClick={() => openCitationDialog({ kind, id, name })}
      >
        Cite
      </button>
      {/* Portraits need the credits that come with the descriptions. */}
      {details.status !== 'loading' && (
        <button
          type="button"
          className="link-button"
          title="Make a picture of its connections"
          aria-haspopup="dialog"
          onClick={() => showConnections(index, details, { kind, id, name })}
        >
          Save as image
        </button>
      )}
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

function showConnections(index: GraphIndex, details: DetailsState, entry: NamedEntry): void {
  openPictureDialog(`Connections of ${entry.name}`, {
    fileName: `philosomap-${entry.id}`,
    description: `${entry.name} in the middle of the entries connected to it, grouped by relation. They are also listed on the entry’s page.`,
    draw: async () => {
      // Loaded only when asked for: few readers need it on a visit.
      const { drawConnections } = await import('../picture/connectionsPicture.ts');
      const texts = details.status === 'loaded' ? details.details : null;
      return drawConnections(index, texts, entry, mapLook(currentDisplay()));
    },
  });
}
