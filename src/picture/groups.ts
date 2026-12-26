/** What the picture of an entry's connections shows, taken from the data. */
import type { GraphIndex } from '../data/graphIndex.ts';
import type { Details } from '../data/schema.ts';
import { groupConceptLinks, groupThinkerConcepts } from '../details/conceptLinks.ts';
import { groupRelations } from '../details/relations.ts';
import type { MapLook } from '../map/look.ts';
import { eraColorIn } from '../map/palettes.ts';
import { mapPortraitUrl } from '../map/portrait.ts';
import { estimatedBirthYear } from '../map/timeline.ts';
import { findEntry } from '../namedEntry.ts';
import type { Selection } from '../route.ts';
import type { PictureGroup, PictureLink, PictureNode } from './connectionsLayout.ts';

/** An entry's connections, grouped and named as in the drawer. */
export function connectionGroups(
  index: GraphIndex,
  { kind, id }: Selection,
  look: PictureLook,
): PictureGroup[] {
  const { edges, conceptLinks, thinkers } = index.graph;
  const link = (otherId: string, confidence: PictureLink['confidence']) => ({
    node: pictureNode(index, otherId, look),
    confidence,
  });
  if (kind === 'concept') return conceptGroups(groupConceptLinks(conceptLinks, id));

  const relations = groupRelations(edges, id).map(({ label, entries }): PictureGroup => ({
    label,
    // A group holds relations of one type.
    color: look.palette.relations[entries[0]!.edge.type],
    links: entries.map(({ otherId, edge }) => link(otherId, edge.confidence)),
  }));
  if (kind === 'thinker') {
    const concepts = conceptGroups(groupThinkerConcepts(conceptLinks, id));
    return [
      ...relations,
      ...concepts.map((group) => ({ ...group, label: `${group.label} the concept` })),
    ];
  }
  const members = thinkers.filter(({ schools }) => schools.includes(id));
  if (members.length === 0) return relations;
  const membership: PictureGroup = {
    label: 'Members',
    color: look.palette.concept,
    links: members.map((member) => link(member.id, 'documented')),
  };
  return [membership, ...relations];

  function conceptGroups(groups: ReturnType<typeof groupConceptLinks>): PictureGroup[] {
    return groups.map(({ role, label, entries }) => ({
      label,
      color: look.palette.roles[role],
      links: entries.map((entry) => link(entry.otherId, entry.link.confidence)),
    }));
  }
}

export interface PictureLook extends Pick<MapLook, 'palette' | 'portraits'> {
  /** The text of entries, with the credits of their portraits; a portrait without one is not shown. */
  details: Details | null;
}

/** How an entry is drawn in a picture. */
export function pictureNode(index: GraphIndex, id: string, look: PictureLook): PictureNode {
  const thinker = index.thinkers.get(id);
  if (!thinker) {
    return {
      id,
      name: findEntry(index, id)?.name ?? id,
      tier: 1,
      year: undefined,
      color: look.palette.concept,
      image: null,
      shape: 'square',
    };
  }
  const color = eraColorIn(look.palette, index.eraOrder.get(thinker.eras[0] ?? '') ?? 0);
  const isShown = look.portraits && look.details?.thinkers[id]?.portrait !== undefined;
  return {
    id,
    name: thinker.name,
    tier: thinker.tier,
    year: estimatedBirthYear(thinker),
    color,
    image: mapPortraitUrl(
      { name: thinker.name, image: isShown ? thinker.image : undefined },
      color,
    ),
    shape: 'circle',
  };
}
