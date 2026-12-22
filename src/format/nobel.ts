import type { NobelPrize, NobelRecord } from '../data/schema.ts';

const PRIZE_NAMES: Record<NobelPrize, string> = {
  physics: 'Physics',
  chemistry: 'Chemistry',
  medicine: 'Physiology or Medicine',
  literature: 'Literature',
  peace: 'Peace',
  economics: 'Economic Sciences',
};

/** Prizes won and nominations as readers see them: "Physics (1903); nominated for Peace". */
export function formatNobel({ won, nominated }: NobelRecord): string {
  const prizes = won.map(({ prize, year }) => `${PRIZE_NAMES[prize]} (${year})`);
  const nominations = nominated.map((prize) => PRIZE_NAMES[prize]).join(' and ');
  if (nominations === '') return prizes.join(', ');
  if (prizes.length === 0) return `Nominated for ${nominations}`;
  return `${prizes.join(', ')}; nominated for ${nominations}`;
}
