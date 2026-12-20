/** Colours and sizes shared by the map and its legend. */
import type { ConceptRole, RelationType } from '../data/schema.ts';

export { CONCEPT_NODE_SIZE, nodeSize } from '../data/nodeSize.ts';

export const BACKGROUND_COLOR = '#0e1117';
export const LABEL_COLOR = '#e8e6e1';
export const DIMMED_OPACITY = 0.12;
export const NODE_LABEL_FONT_FAMILY = "Georgia, 'Times New Roman', serif";
export const NODE_LABEL_SIZE = 14;
/** The same, as a CSS font shorthand for measuring labels. */
export const NODE_LABEL_FONT = `${NODE_LABEL_SIZE}px ${NODE_LABEL_FONT_FAMILY}`;

/**
 * One colour per era, in chronological order. Eras beyond the list reuse it from
 * the start; extend it when the dataset reaches that far. The colours were
 * chosen to stay apart from one another and readable under white initials;
 * theme.test.ts checks both, so a new colour must pass it too.
 */
export const ERA_COLORS = [
  '#bc7a74', // terracotta
  '#557fd9', // cornflower blue
  '#8557b7', // violet
  '#36897e', // teal
  '#af3d53', // crimson
  '#528517', // leaf green
  '#8f7b42', // khaki
  '#3d5db9', // indigo
  '#b95698', // magenta
  '#359fc1', // sky
  '#0ba769', // jade
  '#8c9c0f', // olive
  '#bd580f', // burnt orange
  '#d28100', // saffron
  '#706070', // dusty mauve
] as const;

export function eraColor(eraIndex: number): string {
  return ERA_COLORS[eraIndex % ERA_COLORS.length] as string;
}

export const RELATION_STYLES: Record<RelationType, { color: string; label: string }> = {
  studied_under: { color: '#e0b84f', label: 'Teacher → student' },
  influenced_by: { color: '#7f9cc4', label: 'Influence → influenced' },
  critiqued: { color: '#e0605a', label: 'Critic → criticized' },
  collaborated: { color: '#5fc28a', label: 'Collaborated' },
  debated: { color: '#c98be0', label: 'Debated' },
};

/** Concepts are squares in parchment, apart from the era colours of thinkers. */
export const CONCEPT_COLOR = '#d8ccb0';

/** Links between thinkers and concepts, by the thinker's part in the concept. */
export const CONCEPT_ROLE_STYLES: Record<ConceptRole, { color: string; label: string }> = {
  originated: { color: '#efe3c4', label: 'Originated' },
  developed: { color: '#9d937d', label: 'Developed' },
  adopted: { color: '#6f6858', label: 'Adopted' },
  critiqued: { color: '#e0605a', label: 'Criticized' },
};

/**
 * Dash patterns in pixels. Sigma's dashed layer draws nothing when the gap is 0,
 * so a solid line is one dash longer than any edge can be on screen.
 */
const SOLID = { dash: 1_000_000, gap: 1 };
const DASHED = { dash: 6, gap: 4 };
const DOTTED = { dash: 2, gap: 4 };

export const CONFIDENCE_STYLES = {
  documented: { ...SOLID, label: 'Documented' },
  traditional: { ...DASHED, label: 'Traditional' },
  scholarly: { ...DASHED, label: 'Scholarly inference' },
  contested: { ...DOTTED, label: 'Contested' },
} as const;

/** One legend row per line style (traditional and scholarly look the same). */
export const CONFIDENCE_LEGEND = [
  { ...SOLID, label: 'Documented' },
  { ...DASHED, label: 'Traditional or scholarly' },
  { ...DOTTED, label: 'Contested' },
] as const;

/**
 * The timeline packs thinkers into rows, so nodes are drawn smaller there; the
 * order of tiers is kept.
 */
export const TIMELINE_NODE_SCALE = 0.6;
