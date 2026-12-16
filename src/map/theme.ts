/** Colours and sizes shared by the map and its legend. */
import type { RelationType } from '../data/schema.ts';

export { nodeSize } from '../data/nodeSize.ts';

export const BACKGROUND_COLOR = '#0e1117';
export const LABEL_COLOR = '#e8e6e1';
export const DIMMED_OPACITY = 0.12;
export const NODE_LABEL_FONT_FAMILY = "Georgia, 'Times New Roman', serif";
export const NODE_LABEL_SIZE = 14;
/** The same, as a CSS font shorthand for measuring labels. */
export const NODE_LABEL_FONT = `${NODE_LABEL_SIZE}px ${NODE_LABEL_FONT_FAMILY}`;

/**
 * One colour per era, in chronological order. Eras beyond the list reuse it from
 * the start; extend it when the dataset reaches that far.
 */
const ERA_COLORS = [
  '#b5713a', // bronze
  '#3f74b8', // aegean blue
  '#8556b8', // violet
  '#2f8f82', // teal
  '#b84a5a', // rose
  '#5f8f34', // olive
  '#a8821f', // ochre
  '#4b62c4', // indigo
  '#b8508f', // magenta
  '#3a9fc4', // sky
  '#3aa35c', // emerald
  '#a8c43c', // lime
  '#d9553a', // vermilion
  '#e39a2a', // saffron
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
