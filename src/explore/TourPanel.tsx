import type { GraphIndex } from '../data/graphIndex.ts';
import type { Tour } from '../data/schema.ts';
import type { TourPosition } from '../view.ts';

interface TourPanelProps {
  index: GraphIndex;
  /** Every tour, in the order to list them. */
  tours: readonly Tour[];
  /** The tour under way, or null to list the tours. */
  position: TourPosition | null;
  onStart: (tour: Tour) => void;
  /** Goes to a step of the tour under way, counted from zero. */
  onStep: (step: number) => void;
  /** Ends the tour and lists the tours again. */
  onLeave: () => void;
}

/** Lists the guided tours, or narrates the step of the one under way. */
export function TourPanel({ index, tours, position, onStart, onStep, onLeave }: TourPanelProps) {
  const tour = position && tours.find(({ id }) => id === position.id);
  if (!position || !tour) return <TourList tours={tours} onStart={onStart} />;

  const step = tour.steps[position.step]!;
  const isLast = position.step === tour.steps.length - 1;
  return (
    <section className="panel tour-panel tour-step" aria-label="Guided tour">
      <p className="tour-progress">
        {tour.title} · Step {position.step + 1} of {tour.steps.length}
      </p>
      <div aria-live="polite">
        <h2 className="tour-stop">{index.thinkers.get(step.thinker)?.name ?? step.thinker}</h2>
        <p className="tour-text">{step.text}</p>
      </div>
      <div className="tour-nav">
        <button
          type="button"
          className="tool-button"
          disabled={position.step === 0}
          onClick={() => onStep(position.step - 1)}
        >
          Back
        </button>
        <button
          type="button"
          className="tool-button tour-next"
          onClick={() => (isLast ? onLeave() : onStep(position.step + 1))}
        >
          {isLast ? 'Finish' : 'Next'}
        </button>
        <button type="button" className="text-button" onClick={onLeave}>
          All tours
        </button>
      </div>
    </section>
  );
}

function TourList({ tours, onStart }: { tours: readonly Tour[]; onStart: (tour: Tour) => void }) {
  return (
    <section className="panel tour-panel" aria-label="Guided tours">
      <ul className="tour-list">
        {tours.map((tour) => (
          <li key={tour.id}>
            <button type="button" className="tour-pick" onClick={() => onStart(tour)}>
              <span className="tour-pick-title">{tour.title}</span>
              <span className="tour-pick-summary">
                {tour.summary} · {tour.steps.length} steps
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
