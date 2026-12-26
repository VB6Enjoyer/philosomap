import type { GraphIndex } from '../data/graphIndex.ts';
import type { MapThinker } from '../data/schema.ts';
import { useDisplay } from '../display/useDisplay.ts';
import { formatDate, formatLifespan } from '../format/dates.ts';
import { kindLabel } from '../format/kind.ts';
import { nativeLanguage } from '../format/nativeLanguage.ts';
import { formatNobel } from '../format/nobel.ts';
import { eraColorIn, paletteOf } from '../map/palettes.ts';
import { ConceptLinkList } from './ConceptLinkList.tsx';
import { groupThinkerConcepts } from './conceptLinks.ts';
import { DetailsNotice } from './DetailsNotice.tsx';
import { EntryActions } from './EntryActions.tsx';
import { EntityLink } from './EntityLink.tsx';
import { Portrait } from './Portrait.tsx';
import { PortraitCredit } from './PortraitCredit.tsx';
import { RelationList } from './RelationList.tsx';
import { SourcingNote } from './SourcingNote.tsx';
import type { DetailsState } from './useDetails.ts';

interface ThinkerDetailsProps {
  index: GraphIndex;
  thinker: MapThinker;
  details: DetailsState;
  onSuggestRelation: () => void;
  onCompare: () => void;
}

export function ThinkerDetails({
  index,
  thinker,
  details,
  onSuggestRelation,
  onCompare,
}: ThinkerDetailsProps) {
  const text = details.status === 'loaded' ? details.details.thinkers[thinker.id] : undefined;
  const lifespan = formatLifespan(thinker);
  const display = useDisplay();
  const color = eraColorIn(paletteOf(display), index.eraOrder.get(thinker.eras[0] ?? '') ?? 0);
  const image = display.images === 'on' ? thinker.image : undefined;
  const eraNames = thinker.eras.map((era) => index.eras.get(era)?.name ?? era);

  return (
    <article className="details">
      <header className="details-header">
        <Portrait thinker={{ name: thinker.name, image }} color={color} />
        <div>
          <h2>{thinker.name}</h2>
          {thinker.native_name && (
            <p className="native-name" lang={nativeLanguage(thinker)}>
              {thinker.native_name}
            </p>
          )}
          {lifespan && <p className="lifespan">{lifespan}</p>}
        </div>
      </header>

      <EntryActions
        index={index}
        details={details}
        kind="thinker"
        id={thinker.id}
        name={thinker.name}
        onCompare={onCompare}
      />

      <dl className="facts">
        {thinker.origin && (
          <>
            <dt>Origin</dt>
            <dd>
              {thinker.origin.place}
              {thinker.origin.modern_country && ` (today ${thinker.origin.modern_country})`}
            </dd>
          </>
        )}
        {thinker.country && (
          <>
            <dt>Country</dt>
            <dd>{thinker.country}</dd>
          </>
        )}
        <dt>Era</dt>
        <dd>{eraNames.join(', ')}</dd>
        {thinker.schools.length > 0 && (
          <>
            <dt>School</dt>
            <dd>
              {thinker.schools.map((school, position) => (
                <span key={school}>
                  {position > 0 && ', '}
                  <EntityLink index={index} id={school} />
                </span>
              ))}
            </dd>
          </>
        )}
        {thinker.kind !== 'philosopher' && (
          <>
            <dt>Known as</dt>
            <dd>{kindLabel(thinker.kind)}</dd>
          </>
        )}
        {thinker.nobel && (
          <>
            <dt>Nobel Prize</dt>
            <dd>{formatNobel(thinker.nobel)}</dd>
          </>
        )}
      </dl>

      {thinker.fields.length > 0 && (
        <ul className="tags" aria-label="Fields">
          {thinker.fields.map((field) => (
            <li key={field}>{field.replaceAll('-', ' ')}</li>
          ))}
        </ul>
      )}

      <DetailsNotice details={details} />
      {text && <p className="summary">{text.summary}</p>}
      <SourcingNote
        index={index}
        entry={{ kind: 'thinker', id: thinker.id, name: thinker.name }}
        details={details}
      />

      {text && text.key_ideas.length > 0 && (
        <section>
          <h3>Key ideas</h3>
          <dl className="ideas">
            {text.key_ideas.map((idea) => (
              <div key={idea.title}>
                <dt>{idea.title}</dt>
                <dd>{idea.text}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {text && text.works.length > 0 && (
        <section>
          <h3>Works</h3>
          <ul className="works">
            {text.works.map((work) => (
              <li key={work.title}>
                <cite>{work.title}</cite>
                {work.date && ` (${formatDate(work.date)})`}
              </li>
            ))}
          </ul>
        </section>
      )}

      <RelationList index={index} entityId={thinker.id} details={details} />

      <ConceptLinkList
        index={index}
        title="Concepts"
        groups={groupThinkerConcepts(index.graph.conceptLinks, thinker.id)}
        details={details}
      />

      <p className="suggest-prompt">
        Know of a relation missing here?{' '}
        <button type="button" className="link-button" onClick={onSuggestRelation}>
          Suggest a relation
        </button>
      </p>

      {image && text?.portrait && <PortraitCredit portrait={text.portrait} />}
    </article>
  );
}
