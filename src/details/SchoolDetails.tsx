import type { GraphIndex } from '../data/graphIndex.ts';
import type { MapSchool } from '../data/schema.ts';
import { DetailsNotice } from './DetailsNotice.tsx';
import { EntryActions } from './EntryActions.tsx';
import { EntityLink } from './EntityLink.tsx';
import { RelationList } from './RelationList.tsx';
import { SourcingNote } from './SourcingNote.tsx';
import type { DetailsState } from './useDetails.ts';

interface SchoolDetailsProps {
  index: GraphIndex;
  school: MapSchool;
  details: DetailsState;
}

export function SchoolDetails({ index, school, details }: SchoolDetailsProps) {
  const text = details.status === 'loaded' ? details.details.schools[school.id] : undefined;
  const members = index.graph.thinkers.filter((thinker) => thinker.schools.includes(school.id));
  const eraNames = school.eras.map((era) => index.eras.get(era)?.name ?? era);

  return (
    <article className="details">
      <header className="details-header">
        <div>
          <p className="eyebrow">School</p>
          <h2>{school.name}</h2>
          <p className="lifespan">{eraNames.join(', ')}</p>
        </div>
      </header>

      <EntryActions
        index={index}
        details={details}
        kind="school"
        id={school.id}
        name={school.name}
      />

      <DetailsNotice details={details} />
      {text && <p className="summary">{text.summary}</p>}
      <SourcingNote
        index={index}
        entry={{ kind: 'school', id: school.id, name: school.name }}
        details={details}
      />

      {members.length > 0 && (
        <section>
          <h3>Members</h3>
          <ul className="members">
            {members.map((member) => (
              <li key={member.id}>
                <EntityLink index={index} id={member.id} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <RelationList index={index} entityId={school.id} details={details} />
    </article>
  );
}
