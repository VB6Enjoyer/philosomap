import type { GraphEdge, RelationType } from '../data/schema.ts';

export interface RelatedEntry {
  /** ID of the thinker or school on the other end. */
  otherId: string;
  edge: GraphEdge;
}

export interface RelationGroup {
  label: string;
  entries: RelatedEntry[];
}

type Side = 'outgoing' | 'incoming';

/**
 * How each relation reads from either end. "Outgoing" is the side that recorded
 * it (the student, the critic); symmetric relations read the same from both.
 * Listed in the order the drawer shows them.
 */
const GROUP_LABELS: readonly { type: RelationType; side: Side; label: string }[] = [
  { type: 'studied_under', side: 'outgoing', label: 'Studied under' },
  { type: 'studied_under', side: 'incoming', label: 'Taught' },
  { type: 'influenced_by', side: 'outgoing', label: 'Influenced by' },
  { type: 'influenced_by', side: 'incoming', label: 'Influenced' },
  { type: 'collaborated', side: 'outgoing', label: 'Collaborated with' },
  { type: 'debated', side: 'outgoing', label: 'Debated' },
  { type: 'critiqued', side: 'outgoing', label: 'Critiqued' },
  { type: 'critiqued', side: 'incoming', label: 'Criticized by' },
];

/** Groups every relation touching `entityId` under a label written from its point of view. */
export function groupRelations(edges: GraphEdge[], entityId: string): RelationGroup[] {
  return GROUP_LABELS.map(({ type, side, label }) => ({
    label,
    entries: edges
      .filter(
        (edge) => edge.type === type && touches(edge, entityId, edge.symmetric ? 'any' : side),
      )
      .map((edge) => ({ otherId: edge.source === entityId ? edge.target : edge.source, edge })),
  })).filter((group) => group.entries.length > 0);
}

function touches(edge: GraphEdge, entityId: string, side: Side | 'any'): boolean {
  if (side === 'outgoing') return edge.source === entityId;
  if (side === 'incoming') return edge.target === entityId;
  return edge.source === entityId || edge.target === entityId;
}
