import type { GraphIndex } from '../data/graphIndex.ts';
import type { School } from '../data/schema.ts';
import { EntityLink } from './EntityLink.tsx';
import { RelationList } from './RelationList.tsx';

interface SchoolDetailsProps {
  index: GraphIndex;
  school: Omit<School, 'relations'>;
}

export function SchoolDetails({ index, school }: SchoolDetailsProps) {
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

      <p className="summary">{school.summary}</p>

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

      <RelationList index={index} entityId={school.id} />
    </article>
  );
}
