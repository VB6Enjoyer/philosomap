import type { GraphIndex } from '../data/graphIndex.ts';
import type { Thinker } from '../data/schema.ts';
import { formatDate, formatLifespan } from '../format/dates.ts';
import { portraitUrl } from '../map/portrait.ts';
import { eraColor } from '../map/theme.ts';
import { EntityLink } from './EntityLink.tsx';
import { PortraitCredit } from './PortraitCredit.tsx';
import { RelationList } from './RelationList.tsx';

interface ThinkerDetailsProps {
  index: GraphIndex;
  thinker: Omit<Thinker, 'relations'>;
}

export function ThinkerDetails({ index, thinker }: ThinkerDetailsProps) {
  const lifespan = formatLifespan(thinker);
  const color = eraColor(index.eraOrder.get(thinker.eras[0] ?? '') ?? 0);
  const eraNames = thinker.eras.map((era) => index.eras.get(era)?.name ?? era);

  return (
    <article className="details">
      <header className="details-header">
        <img className="portrait" src={portraitUrl(thinker, color)} alt="" />
        <div>
          <h2>{thinker.name}</h2>
          {thinker.native_name && <p className="native-name">{thinker.native_name}</p>}
          {lifespan && <p className="lifespan">{lifespan}</p>}
        </div>
      </header>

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
            <dd className="capitalized">{thinker.kind}</dd>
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

      <p className="summary">{thinker.summary}</p>

      {thinker.key_ideas.length > 0 && (
        <section>
          <h3>Key ideas</h3>
          <dl className="ideas">
            {thinker.key_ideas.map((idea) => (
              <div key={idea.title}>
                <dt>{idea.title}</dt>
                <dd>{idea.text}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {thinker.works.length > 0 && (
        <section>
          <h3>Works</h3>
          <ul className="works">
            {thinker.works.map((work) => (
              <li key={work.title}>
                <cite>{work.title}</cite>
                {work.date && ` (${formatDate(work.date)})`}
              </li>
            ))}
          </ul>
        </section>
      )}

      <RelationList index={index} entityId={thinker.id} />

      {thinker.image && <PortraitCredit image={thinker.image} />}
    </article>
  );
}
