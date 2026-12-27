import { useEffect, useMemo, useState, type Ref } from 'react';
import type { DetailsState } from './details/useDetails.ts';
import type { GraphIndex } from './data/graphIndex.ts';
import type { Tour } from './data/schema.ts';
import { ComparePanel } from './explore/ComparePanel.tsx';
import { countActiveFilters, type Filters } from './explore/filters.ts';
import { FilterPanel } from './explore/FilterPanel.tsx';
import type { PathStep } from './explore/path.ts';
import { PathPanel } from './explore/PathPanel.tsx';
import { SearchBox } from './explore/SearchBox.tsx';
import { indexTexts } from './explore/textIndex.ts';
import { TourPanel } from './explore/TourPanel.tsx';
import { FavoritesPanel } from './favorites/FavoritesPanel.tsx';
import { formatCount } from './format/count.ts';
import { menuIsSheet, menuStartsOpen } from './menu.ts';
import { RecentPanel } from './recent/RecentPanel.tsx';
import { openReportDialog } from './report/dialog.ts';
import type { Selection } from './route.ts';
import { SuggestPanel, type SuggestPrefill } from './suggest/SuggestPanel.tsx';
import {
  FOCUS_DEPTHS,
  LINEAGE_GENERATIONS,
  type LayoutMode,
  type NodeSizing,
  type OpenPanel,
  type PathEnds,
  type TourPosition,
} from './view.ts';

const LAYOUTS: { mode: LayoutMode; label: string }[] = [
  { mode: 'constellation', label: 'Network' },
  { mode: 'timeline', label: 'Timeline' },
  { mode: 'lineage', label: 'Lineage' },
  { mode: 'geography', label: 'Geography' },
];

const SIZINGS: { sizing: NodeSizing; label: string; description: string }[] = [
  { sizing: 'rank', label: 'Rank', description: 'Canonical thinkers largest' },
  {
    sizing: 'influence',
    label: 'Influence',
    description: 'By how many of the thinkers shown each taught or influenced',
  },
];

interface ControlsProps {
  ref?: Ref<HTMLDivElement>;
  index: GraphIndex;
  /** The entries' text, whose works and key ideas the search covers once loaded. */
  details: DetailsState;
  onSelect: (selection: Selection) => void;
  layout: LayoutMode;
  onLayoutChange: (layout: LayoutMode) => void;
  /** The lineage layout needs a selected thinker to centre on. */
  canShowLineage: boolean;
  /** Name of the thinker whose lineage is shown, or null when it is not. */
  lineageName: string | null;
  generations: number;
  onGenerationsChange: (generations: number) => void;
  sizing: NodeSizing;
  onSizingChange: (sizing: NodeSizing) => void;
  /** Whether concepts are drawn among the thinkers. */
  conceptsShown: boolean;
  onConceptsToggle: () => void;
  /** Concepts are on, but the layout shown leaves them out. */
  conceptsLeftOut: boolean;
  /** Whether relations are left off the map, but for the selection's and a traced path's. */
  connectionsHidden: boolean;
  /** Whether they are left out because the layout has too many to draw, whatever the reader chose. */
  connectionsCrowded: boolean;
  onConnectionsToggle: () => void;
  /** Whether the time slider is open. */
  timeShown: boolean;
  onTimeToggle: () => void;
  panel: OpenPanel;
  onPanelChange: (panel: OpenPanel) => void;
  /** Filled in as the thinker of a suggested relation when the form first opens. */
  selectedThinker: string | null;
  /** The thinker the drawer last asked the form to suggest a relation for. */
  suggestPrefill: SuggestPrefill | null;
  filters: Filters;
  onFiltersChange: (filters: Filters) => void;
  shownCount: number;
  focusDepth: number;
  onFocusDepthChange: (depth: number) => void;
  /** Focus mode needs a selected thinker to centre on. */
  canFocus: boolean;
  pathEnds: PathEnds;
  onPathEndsChange: (fromId: string | null, toId: string | null) => void;
  path: PathStep[] | null | undefined;
  compared: PathEnds;
  onComparedChange: (compared: PathEnds) => void;
  /** Whether filters or focus mode hide part of the map. */
  narrowed: boolean;
  /** Visible thinkers the network leaves out until the camera zooms in. */
  hiddenByZoom: number;
  /** Thinkers the geography layout leaves out because their birthplace is not known. */
  unplacedCount: number;
  /** The reader's starred entries, in the order they were added. */
  favoriteIds: readonly string[];
  /** Whether every other thinker is left off the map. */
  onlyFavorites: boolean;
  onOnlyFavoritesChange: (onlyFavorites: boolean) => void;
  /** Every guided tour, in the order to list them. */
  tours: readonly Tour[];
  tour: TourPosition | null;
  onTourStart: (tour: Tour) => void;
  onTourStep: (step: number) => void;
  onTourLeave: () => void;
  /** Offers a picture of the map. */
  onSaveImage: () => void;
  /** Opens a random thinker among those the filters leave on the map. */
  onRandom: () => void;
}

const MENU_ID = 'map-menu';

/** Whether a click on `target` inside the menu was a choice that should close it. */
export function closesMenu(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const button = target.closest('button, a');
  return button !== null && !button.matches(':disabled');
}

/**
 * Title, search, the toolbar and whichever tool panel is open, stacked top left.
 * The Menu button beside the search shows and hides the toolbar, which starts
 * hidden on screens narrower than a laptop; on phones it opens as a sheet that
 * also holds the page links.
 */
export function Controls(props: ControlsProps) {
  const { index, details, panel, onPanelChange, filters } = props;
  const texts = useMemo(
    () => (details.status === 'loaded' ? indexTexts(details.details.thinkers) : undefined),
    [details],
  );
  const filterCount = countActiveFilters(filters);
  const togglePanel = (name: Exclude<OpenPanel, null>) =>
    onPanelChange(panel === name ? null : name);
  // Once opened, the suggestion form stays mounted (hidden behind other panels)
  // so a half-written suggestion survives a look at the filters or a path.
  const [suggestStarted, setSuggestStarted] = useState(panel === 'suggest');
  if (panel === 'suggest' && !suggestStarted) setSuggestStarted(true);
  const [menuOpen, setMenuOpen] = useState(() => menuStartsOpen(window.innerWidth));
  // On phones the menu is a sheet covering the top of the map, so a choice or
  // Escape closes it; wider screens keep the tools shown until they are hidden.
  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && menuIsSheet(window.innerWidth)) setMenuOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);
  const siteLinks = (
    <>
      <a href="/thinkers/">All thinkers</a>
      <a href="/stats/">Stats</a>
      <a href="/games/">Games</a>
      <a href="/about/">About</a>
      <button
        type="button"
        className="link-button"
        aria-expanded={panel === 'suggest'}
        onClick={() => togglePanel('suggest')}
      >
        Suggest an addition
      </button>
      {/* display/boot.ts opens the dialog. */}
      <button type="button" className="link-button" data-display-options aria-haspopup="dialog">
        Accessibility
      </button>
      <button
        type="button"
        className="link-button"
        aria-haspopup="dialog"
        onClick={() => openReportDialog({ kind: 'bug', entry: null })}
      >
        Report a bug
      </button>
    </>
  );

  return (
    <div ref={props.ref} className="controls">
      <header className="app-header">
        <h1>Philosomap</h1>
        <p className="tagline">Who taught, influenced and criticized whom</p>
        <p>
          {formatCount(index.graph.thinkers.length)} thinkers ·{' '}
          {formatCount(index.graph.edges.length)} relations
          {index.graph.concepts.length > 0 &&
            ` · ${formatCount(index.graph.concepts.length)} concepts`}
        </p>
        {props.lineageName && (
          <p className="zoom-hint">
            Those {props.lineageName} learned from above; those who learned from them below
          </p>
        )}
        {props.unplacedCount > 0 && (
          <p className="zoom-hint">
            {props.unplacedCount} without a known birthplace{' '}
            {props.unplacedCount === 1 ? 'is' : 'are'} left out
          </p>
        )}
        {props.conceptsLeftOut && (
          <p className="zoom-hint">Concepts show on the network and the timeline</p>
        )}
        {props.connectionsCrowded && (
          <p className="zoom-hint">Select a thinker to see their connections</p>
        )}
        {props.onlyFavorites && <p className="zoom-hint">Only your favorites are shown</p>}
        {props.hiddenByZoom > 0 && (
          <p className="zoom-hint">Zoom in to see {formatCount(props.hiddenByZoom)} more</p>
        )}
        <nav className="site-links" aria-label="Pages">
          {siteLinks}
        </nav>
      </header>
      <div className="search-row">
        <SearchBox
          index={index}
          texts={texts}
          label="Search thinkers, works, ideas, schools and concepts"
          placeholder="Names, works, ideas…"
          hasShortcut
          onPick={(result) => props.onSelect({ kind: result.kind, id: result.id })}
        />
        <button
          type="button"
          className="tool-button"
          title="Open a thinker picked at random"
          onClick={props.onRandom}
        >
          Random
        </button>
        <button
          type="button"
          className="tool-button menu-button"
          aria-expanded={menuOpen}
          aria-controls={MENU_ID}
          title={menuOpen ? 'Hide the map tools' : 'Show the map tools'}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? 'Hide menu' : 'Menu'}
        </button>
      </div>
      <div
        id={MENU_ID}
        className="map-menu"
        data-open={menuOpen || undefined}
        onClick={(event) => {
          // A choice made in the phone sheet closes it, so the map shows the result.
          if (menuIsSheet(window.innerWidth) && closesMenu(event.target)) setMenuOpen(false);
        }}
      >
        <div className="map-menu-head">
          <span>Map tools</span>
          <button type="button" className="link-button" aria-label="Close menu">
            Close
          </button>
        </div>
        <div className="toolbar" role="toolbar" aria-label="Map tools">
          <div className="segmented" role="group" aria-label="Layout">
            {LAYOUTS.map(({ mode, label }) => (
              <button
                key={mode}
                type="button"
                disabled={mode === 'lineage' && !props.canShowLineage}
                title={
                  mode === 'lineage' && !props.canShowLineage
                    ? 'Select a thinker to see their lineage'
                    : undefined
                }
                aria-pressed={props.layout === mode}
                onClick={() => props.onLayoutChange(mode)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="segmented" role="group" aria-label="Circle size">
            <span className="segmented-label">Size</span>
            {SIZINGS.map(({ sizing, label, description }) => (
              <button
                key={sizing}
                type="button"
                title={description}
                aria-pressed={props.sizing === sizing}
                onClick={() => props.onSizingChange(sizing)}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="tool-button"
            aria-expanded={panel === 'filters'}
            onClick={() => togglePanel('filters')}
          >
            Filters{filterCount > 0 && ` (${filterCount})`}
          </button>
          <button
            type="button"
            className="tool-button"
            aria-expanded={panel === 'favorites'}
            onClick={() => togglePanel('favorites')}
          >
            Favorites{props.favoriteIds.length > 0 && ` (${props.favoriteIds.length})`}
          </button>
          <button
            type="button"
            className="tool-button"
            title="The entries you opened last"
            aria-expanded={panel === 'recent'}
            onClick={() => togglePanel('recent')}
          >
            Recent
          </button>
          <button
            type="button"
            className="tool-button"
            aria-expanded={panel === 'path'}
            onClick={() => togglePanel('path')}
          >
            Path
          </button>
          <button
            type="button"
            className="tool-button"
            title="Set two thinkers side by side"
            aria-expanded={panel === 'compare'}
            onClick={() => togglePanel('compare')}
          >
            Compare
          </button>
          <button
            type="button"
            className="tool-button"
            aria-expanded={props.timeShown}
            onClick={props.onTimeToggle}
          >
            Years
          </button>
          <button
            type="button"
            className="tool-button"
            title="Ideas such as natural law, drawn as squares among the thinkers linked to them"
            aria-pressed={props.conceptsShown}
            onClick={props.onConceptsToggle}
          >
            Concepts
          </button>
          <button
            type="button"
            className="tool-button"
            title="Leave relations off the map, except those of the thinker selected"
            aria-pressed={props.connectionsHidden}
            disabled={props.connectionsCrowded}
            onClick={props.onConnectionsToggle}
          >
            Hide connections
          </button>
          <button
            type="button"
            className="tool-button"
            aria-expanded={panel === 'tours'}
            onClick={() => togglePanel('tours')}
          >
            Tours
          </button>
          <button
            type="button"
            className="tool-button"
            title="Make a picture of the map"
            aria-haspopup="dialog"
            onClick={props.onSaveImage}
          >
            Save as image
          </button>
          {props.layout === 'lineage' ? (
            <div className="segmented" role="group" aria-label="Generations shown each way">
              <span className="segmented-label">Generations</span>
              {LINEAGE_GENERATIONS.map((count) => (
                <button
                  key={count}
                  type="button"
                  aria-pressed={props.generations === count}
                  onClick={() => props.onGenerationsChange(count)}
                >
                  {count}
                </button>
              ))}
            </div>
          ) : (
            <div
              className="segmented"
              role="group"
              aria-label="Focus: steps from the selected thinker"
              title={props.canFocus ? undefined : 'Select a thinker to focus on'}
            >
              <span className="segmented-label">Focus</span>
              {FOCUS_DEPTHS.map((depth) => (
                <button
                  key={depth}
                  type="button"
                  disabled={!props.canFocus}
                  aria-pressed={props.canFocus && props.focusDepth === depth}
                  onClick={() => props.onFocusDepthChange(depth)}
                >
                  {depth === 0 ? 'Off' : depth}
                </button>
              ))}
            </div>
          )}
        </div>
        <nav className="menu-links" aria-label="Pages">
          {siteLinks}
        </nav>
      </div>
      {panel === 'filters' && (
        <FilterPanel
          index={index}
          filters={filters}
          onChange={props.onFiltersChange}
          shownCount={props.shownCount}
        />
      )}
      {panel === 'favorites' && (
        <FavoritesPanel
          index={index}
          ids={props.favoriteIds}
          onlyFavorites={props.onlyFavorites}
          onOnlyFavoritesChange={props.onOnlyFavoritesChange}
        />
      )}
      {panel === 'recent' && <RecentPanel index={index} />}
      {panel === 'path' && (
        <PathPanel
          index={index}
          fromId={props.pathEnds.fromId}
          toId={props.pathEnds.toId}
          onChangeEnds={props.onPathEndsChange}
          path={props.path}
          narrowed={props.narrowed}
        />
      )}
      {panel === 'compare' && (
        <ComparePanel
          index={index}
          details={details}
          compared={props.compared}
          onChange={props.onComparedChange}
          onFindPath={() => {
            props.onPathEndsChange(props.compared.fromId, props.compared.toId);
            onPanelChange('path');
          }}
        />
      )}
      {panel === 'tours' && (
        <TourPanel
          index={index}
          tours={props.tours}
          position={props.tour}
          onStart={props.onTourStart}
          onStep={props.onTourStep}
          onLeave={props.onTourLeave}
        />
      )}
      {suggestStarted && (
        <SuggestPanel
          index={index}
          selectedThinker={props.selectedThinker}
          prefill={props.suggestPrefill}
          hidden={panel !== 'suggest'}
          onClose={() => onPanelChange(null)}
        />
      )}
    </div>
  );
}
