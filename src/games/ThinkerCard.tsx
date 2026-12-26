import type { GraphIndex } from '../data/graphIndex.ts';
import type { MapThinker } from '../data/schema.ts';
import { formatLifespan } from '../format/dates.ts';
import { ThinkerFace } from './ThinkerFace.tsx';

interface ThinkerCardProps {
  world: GraphIndex;
  thinker: MapThinker;
  /** What the thinker is in the game, such as "From". */
  label?: string;
}

/** A thinker a game asks about: their face, name and time. */
export function ThinkerCard({ world, thinker, label }: ThinkerCardProps) {
  const eras = thinker.eras.map((id) => world.eras.get(id)?.name).filter(Boolean);
  return (
    <div className="thinker-card">
      <ThinkerFace index={world} thinker={thinker} isLarge />
      <div>
        {label && <span className="games-note">{label}</span>}
        <strong>{thinker.name}</strong>
        <span className="games-note">{formatLifespan(thinker)}</span>
        <span className="games-note">{eras.join(', ')}</span>
      </div>
    </div>
  );
}
