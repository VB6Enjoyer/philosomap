/** Difficulty: how far down the ranks of thinkers a game goes. */
import { indexGraph, type GraphIndex } from '../data/graphIndex.ts';

export const DIFFICULTIES = ['easy', 'medium', 'hard', 'impossible'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

interface DifficultyRule {
  label: string;
  /** Lowest rank in play, from 1 (canonical) to 4 (minor). */
  maxTier: number;
  description: string;
}

export const DIFFICULTY_RULES: Record<Difficulty, DifficultyRule> = {
  easy: { label: 'Easy', maxTier: 1, description: 'Only the best-known thinkers' },
  medium: { label: 'Medium', maxTier: 2, description: 'Major thinkers too' },
  hard: { label: 'Hard', maxTier: 3, description: 'All but the most obscure thinkers' },
  impossible: { label: 'Impossible', maxTier: 4, description: 'Every thinker on the map' },
};

/** The thinkers of a game, and only the relations among them. */
export function gameWorld(index: GraphIndex, difficulty: Difficulty): GraphIndex {
  const { maxTier } = DIFFICULTY_RULES[difficulty];
  const thinkers = index.graph.thinkers.filter(({ tier }) => tier <= maxTier);
  const ids = new Set(thinkers.map(({ id }) => id));
  const edges = index.graph.edges.filter(
    ({ source, target }) => ids.has(source) && ids.has(target),
  );
  return indexGraph({ ...index.graph, thinkers, edges });
}
