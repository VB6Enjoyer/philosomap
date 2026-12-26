import { useId, useState, type FormEvent, type ReactNode } from 'react';
import type { GraphIndex } from '../data/graphIndex.ts';
import { CONFIDENCE_LEVELS, RELATION_TYPES, THINKER_KINDS } from '../data/vocabulary.ts';
import { SearchBox } from '../explore/SearchBox.tsx';
import { kindLabel } from '../format/kind.ts';
import { CONFIDENCE_STYLES } from '../map/theme.ts';
import { openReportDialog } from '../report/dialog.ts';
import type { EntityKind } from '../route.ts';
import {
  CONFIDENCE_HINTS,
  EMPTY_RELATION,
  FORM_LIMITS,
  RELATION_VERBS,
  buildRelationSuggestion,
  buildThinkerSuggestion,
  type RelationDraft,
  type ThinkerDraft,
} from './form.ts';
import { sendSuggestion, type SendResult } from './send.ts';

type SuggestionKind = 'relation' | 'thinker';

/** Asks the panel to suggest a relation for this thinker; a new `at` asks again. */
export interface SuggestPrefill {
  thinker: string;
  at: number;
}

interface SuggestPanelProps {
  index: GraphIndex;
  /** The selected thinker when the panel first opens, filled in as the relation's thinker. */
  selectedThinker: string | null;
  prefill: SuggestPrefill | null;
  /** Kept mounted while another panel is open, so nothing typed is lost. */
  hidden: boolean;
  onClose: () => void;
}

type Sending =
  | { state: 'editing'; error: string | null }
  | { state: 'sending' }
  | { state: 'sent'; url: string | null };

const THINKERS_ONLY: readonly EntityKind[] = ['thinker'];
const THINKERS_AND_SCHOOLS: readonly EntityKind[] = ['thinker', 'school'];
/** Only a link to a pull request on GitHub is shown to the reader. */
const PULL_REQUEST_URL = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+$/;

function emptyThinker(index: GraphIndex): ThinkerDraft {
  return {
    name: '',
    nativeName: '',
    kind: 'philosopher',
    born: '',
    died: '',
    era: index.graph.eras[0]?.id ?? '',
    wikidata: '',
    summary: '',
    relations: [EMPTY_RELATION],
  };
}

/**
 * The suggestion form: a reader proposes a relation between thinkers on the
 * map, or a thinker who is missing. Each suggestion becomes a pull request on
 * GitHub, reviewed before anything reaches the map.
 */
export function SuggestPanel({
  index,
  selectedThinker,
  prefill,
  hidden,
  onClose,
}: SuggestPanelProps) {
  const [kind, setKind] = useState<SuggestionKind>('relation');
  const [thinker, setThinker] = useState<string | null>(prefill?.thinker ?? selectedThinker);
  const [relation, setRelation] = useState<RelationDraft>(EMPTY_RELATION);
  const [newThinker, setNewThinker] = useState<ThinkerDraft>(() => emptyThinker(index));
  const [credit, setCredit] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [sending, setSending] = useState<Sending>({ state: 'editing', error: null });

  // A "Suggest a relation" link in the drawer starts a relation for its thinker.
  const [appliedPrefill, setAppliedPrefill] = useState(prefill);
  if (prefill !== appliedPrefill) {
    setAppliedPrefill(prefill);
    if (prefill) {
      setKind('relation');
      setThinker(prefill.thinker);
      if (sending.state === 'sent') startOver();
    }
  }

  function startOver() {
    setRelation(EMPTY_RELATION);
    setNewThinker(emptyThinker(index));
    setSending({ state: 'editing', error: null });
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const built =
      kind === 'relation'
        ? buildRelationSuggestion(thinker, relation, credit)
        : buildThinkerSuggestion(newThinker, credit);
    if (!built.ok) {
      setSending({ state: 'editing', error: built.error });
      return;
    }
    setSending({ state: 'sending' });
    const result: SendResult = await sendSuggestion(built.request, honeypot);
    setSending(
      result.ok ? { state: 'sent', url: result.url } : { state: 'editing', error: result.error },
    );
  };

  return (
    <section className="panel suggest-panel" aria-label="Suggest an addition" hidden={hidden}>
      <header className="suggest-header">
        <h2>Suggest an addition</h2>
        <button type="button" className="text-button" onClick={onClose} aria-label="Close">
          ×
        </button>
      </header>
      {sending.state === 'sent' ? (
        <Thanks url={sending.url} onStartOver={startOver} />
      ) : (
        <form onSubmit={submit} noValidate>
          <p className="panel-hint">
            Each suggestion opens a pull request on GitHub, public and reviewed before it reaches
            the map. Please cite sources, in your own words.
          </p>
          <p className="panel-hint">
            Missing something else, such as a school or a work?{' '}
            <button
              type="button"
              className="link-button"
              aria-haspopup="dialog"
              onClick={() => openReportDialog({ kind: 'addition', entry: null })}
            >
              Describe it
            </button>
          </p>
          <div className="segmented suggest-kind" role="group" aria-label="What to suggest">
            <button
              type="button"
              aria-pressed={kind === 'relation'}
              onClick={() => setKind('relation')}
            >
              A relation
            </button>
            <button
              type="button"
              aria-pressed={kind === 'thinker'}
              onClick={() => setKind('thinker')}
            >
              A thinker
            </button>
          </div>

          {kind === 'relation' ? (
            <>
              <Picker
                index={index}
                label="Thinker"
                hint="The student, the one influenced, the critic"
                id={thinker}
                kinds={THINKERS_ONLY}
                onChange={setThinker}
              />
              <RelationFields index={index} draft={relation} onChange={setRelation} />
            </>
          ) : (
            <ThinkerFields index={index} draft={newThinker} onChange={setNewThinker} />
          )}

          <Field label="Your name (optional)" hint="To thank you in the pull request">
            {(control) => (
              <input
                {...control}
                value={credit}
                maxLength={FORM_LIMITS.credit}
                autoComplete="nickname"
                onChange={(event) => setCredit(event.target.value)}
              />
            )}
          </Field>
          {/* Hidden from people; bots that fill in every field fill this in too. */}
          <div className="suggest-trap" aria-hidden="true">
            <label>
              Website
              <input
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(event) => setHoneypot(event.target.value)}
              />
            </label>
          </div>

          {sending.state === 'editing' && sending.error && (
            <p className="suggest-error" role="alert">
              {sending.error}
            </p>
          )}
          <button
            type="submit"
            className="tool-button suggest-submit"
            disabled={sending.state === 'sending'}
          >
            {sending.state === 'sending' ? 'Sending…' : 'Send suggestion'}
          </button>
        </form>
      )}
    </section>
  );
}

function Thanks({ url, onStartOver }: { url: string | null; onStartOver: () => void }) {
  return (
    <div role="status">
      <p>Thank you. Your suggestion is waiting for review.</p>
      {url && PULL_REQUEST_URL.test(url) && (
        <p>
          <a href={url} target="_blank" rel="noreferrer">
            Follow it on GitHub
          </a>
        </p>
      )}
      <button type="button" className="tool-button" onClick={onStartOver}>
        Suggest something else
      </button>
    </div>
  );
}

function ThinkerFields({
  index,
  draft,
  onChange,
}: {
  index: GraphIndex;
  draft: ThinkerDraft;
  onChange: (draft: ThinkerDraft) => void;
}) {
  const isBand = draft.kind === 'band';
  const set = <Key extends keyof ThinkerDraft>(key: Key, value: ThinkerDraft[Key]) =>
    onChange({ ...draft, [key]: value });
  const setRelation = (position: number, relation: RelationDraft) =>
    set(
      'relations',
      draft.relations.map((current, at) => (at === position ? relation : current)),
    );

  return (
    <>
      <Field label="Name">
        {(control) => (
          <input
            {...control}
            value={draft.name}
            maxLength={FORM_LIMITS.name}
            required
            onChange={(event) => set('name', event.target.value)}
          />
        )}
      </Field>
      <Field label="Name in their own language (optional)">
        {(control) => (
          <input
            {...control}
            value={draft.nativeName}
            maxLength={FORM_LIMITS.name}
            onChange={(event) => set('nativeName', event.target.value)}
          />
        )}
      </Field>
      <div className="suggest-row">
        <Field label="Known as">
          {(control) => (
            <select
              {...control}
              value={draft.kind}
              onChange={(event) => set('kind', event.target.value as ThinkerDraft['kind'])}
            >
              {THINKER_KINDS.map((option) => (
                <option key={option} value={option}>
                  {kindLabel(option)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Era">
          {(control) => (
            <select
              {...control}
              value={draft.era}
              onChange={(event) => set('era', event.target.value)}
            >
              {index.graph.eras.map((era) => (
                <option key={era.id} value={era.id}>
                  {era.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <div className="suggest-row">
        <Field label={isBand ? 'Formed' : 'Born'} hint="e.g. 384 BCE, c. 1724">
          {(control) => (
            <input
              {...control}
              value={draft.born}
              maxLength={16}
              onChange={(event) => set('born', event.target.value)}
            />
          )}
        </Field>
        <Field label={isBand ? 'Disbanded' : 'Died'}>
          {(control) => (
            <input
              {...control}
              value={draft.died}
              maxLength={16}
              onChange={(event) => set('died', event.target.value)}
            />
          )}
        </Field>
      </div>
      <Field label="Wikidata ID (optional)" hint="e.g. Q868, from the item’s page">
        {(control) => (
          <input
            {...control}
            value={draft.wikidata}
            maxLength={16}
            spellCheck={false}
            onChange={(event) => set('wikidata', event.target.value)}
          />
        )}
      </Field>
      <Field label="Who they were" hint="A few sentences in your own words">
        {(control) => (
          <textarea
            {...control}
            rows={4}
            value={draft.summary}
            maxLength={FORM_LIMITS.summary}
            required
            onChange={(event) => set('summary', event.target.value)}
          />
        )}
      </Field>
      {draft.relations.map((relation, position) => (
        <fieldset key={position} className="suggest-relation">
          <legend>
            {draft.name.trim() || 'They'}: relation {position + 1}
          </legend>
          <RelationFields
            index={index}
            draft={relation}
            onChange={(next) => setRelation(position, next)}
          />
          {draft.relations.length > 1 && (
            <button
              type="button"
              className="text-button"
              onClick={() =>
                set(
                  'relations',
                  draft.relations.filter((_, at) => at !== position),
                )
              }
            >
              Remove this relation
            </button>
          )}
        </fieldset>
      ))}
      {draft.relations.length < FORM_LIMITS.relations && (
        <button
          type="button"
          className="text-button suggest-add"
          onClick={() => set('relations', [...draft.relations, EMPTY_RELATION])}
        >
          Add another relation
        </button>
      )}
    </>
  );
}

function RelationFields({
  index,
  draft,
  onChange,
}: {
  index: GraphIndex;
  draft: RelationDraft;
  onChange: (draft: RelationDraft) => void;
}) {
  const set = <Key extends keyof RelationDraft>(key: Key, value: RelationDraft[Key]) =>
    onChange({ ...draft, [key]: value });
  return (
    <>
      <Field label="Relation">
        {(control) => (
          <select
            {...control}
            value={draft.type}
            onChange={(event) => set('type', event.target.value as RelationDraft['type'])}
          >
            {RELATION_TYPES.map((type) => (
              <option key={type} value={type}>
                {RELATION_VERBS[type]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Picker
        index={index}
        label="With"
        hint="A thinker or school on the map"
        id={draft.target}
        kinds={THINKERS_AND_SCHOOLS}
        onChange={(target) => set('target', target)}
      />
      <Field label="Confidence" hint={CONFIDENCE_HINTS[draft.confidence]}>
        {(control) => (
          <select
            {...control}
            value={draft.confidence}
            onChange={(event) =>
              set('confidence', event.target.value as RelationDraft['confidence'])
            }
          >
            {CONFIDENCE_LEVELS.map((level) => (
              <option key={level} value={level}>
                {CONFIDENCE_STYLES[level].label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="What happened" hint="A sentence or two in your own words">
        {(control) => (
          <textarea
            {...control}
            rows={2}
            value={draft.note}
            maxLength={FORM_LIMITS.note}
            required
            onChange={(event) => set('note', event.target.value)}
          />
        )}
      </Field>
      <Field label="Sources" hint="One per line: author, work, passage">
        {(control) => (
          <textarea
            {...control}
            rows={2}
            value={draft.sources}
            required
            onChange={(event) => set('sources', event.target.value)}
          />
        )}
      </Field>
    </>
  );
}

/** A thinker or school picked by searching; once picked, its name with a button to clear it. */
function Picker({
  index,
  label,
  hint,
  id,
  kinds,
  onChange,
}: {
  index: GraphIndex;
  label: string;
  hint: string;
  id: string | null;
  kinds: readonly EntityKind[];
  onChange: (id: string | null) => void;
}) {
  const name = id ? (index.thinkers.get(id)?.name ?? index.schools.get(id)?.name) : undefined;
  const searches = kinds.includes('school') ? 'thinkers and schools' : 'thinkers';
  return (
    <div className="suggest-field">
      <span className="suggest-label">{label}</span>
      {name ? (
        <span className="path-end-picked">
          {name}
          <button
            type="button"
            className="text-button"
            onClick={() => onChange(null)}
            aria-label={`Clear ${label}`}
          >
            ×
          </button>
        </span>
      ) : (
        <SearchBox
          index={index}
          label={`${label}: ${hint}`}
          placeholder={`Search ${searches}…`}
          kinds={kinds}
          onPick={(result) => onChange(result.id)}
        />
      )}
      <span className="suggest-hint">{hint}</span>
    </div>
  );
}

/** The props that tie a form control to its label and hint. */
interface ControlProps {
  id: string;
  'aria-describedby': string | undefined;
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: (control: ControlProps) => ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className="suggest-field">
      <label className="suggest-label" htmlFor={id}>
        {label}
      </label>
      {children({ id, 'aria-describedby': hint ? hintId : undefined })}
      {hint && (
        <span id={hintId} className="suggest-hint">
          {hint}
        </span>
      )}
    </div>
  );
}
