import type { GraphIndex } from '../data/graphIndex.ts';
import type { Details } from '../data/schema.ts';
import { describeRelations, relationsBetween } from './connections.ts';

interface RelationNotesProps {
  world: GraphIndex;
  texts: Details['edges'];
  ids: readonly [string, string];
}

/** What the map says of two thinkers: how they are related and the note on each relation. */
export function RelationNotes({ world, texts, ids }: RelationNotesProps) {
  const relations = relationsBetween(world, ...ids);
  return (
    <>
      <p>
        <strong>{describeRelations(world, ...ids)}.</strong>
      </p>
      {relations.map(({ id }) => texts[id] && <p key={id}>{texts[id].note}</p>)}
    </>
  );
}
