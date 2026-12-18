import { useEffect, useRef, useState, type Ref } from 'react';
import { formatDate } from '../format/dates.ts';
import { positionOf, SLIDER_STEPS, yearAt, type YearRange } from './yearSlider.ts';

/** Playing moves the slider this often, by this many steps: the whole span in about 40 s. */
const PLAY_TICK_MS = 100;
const PLAY_STEPS_PER_TICK = 2.5;

interface TimeBarProps {
  ref?: Ref<HTMLElement>;
  year: number;
  range: YearRange;
  onYearChange: (year: number) => void;
  onClose: () => void;
}

/** The time slider: drag or play through the years; the map shows who was born by then. */
export function TimeBar({ ref, year, range, onYearChange, onClose }: TimeBarProps) {
  const [playing, setPlaying] = useState(false);
  // Playing advances from the slider's own position, which rounding to whole years would stall.
  const positionRef = useRef(positionOf(year, range));
  if (yearAt(positionRef.current, range) !== year) positionRef.current = positionOf(year, range);
  const onYearChangeRef = useRef(onYearChange);
  onYearChangeRef.current = onYearChange;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const next = Math.min(positionRef.current + PLAY_STEPS_PER_TICK, SLIDER_STEPS);
      positionRef.current = next;
      onYearChangeRef.current(yearAt(next, range));
      if (next >= SLIDER_STEPS) setPlaying(false);
    }, PLAY_TICK_MS);
    return () => window.clearInterval(timer);
  }, [playing, range]);

  const togglePlaying = () => {
    if (!playing && year >= range.last) {
      // Played to the end: start again from the beginning.
      positionRef.current = 0;
      onYearChange(range.first);
    }
    setPlaying(!playing);
  };
  const label = formatDate({ year });

  return (
    <section ref={ref} className="time-bar" aria-label="Time slider">
      <button type="button" className="tool-button" onClick={togglePlaying}>
        {playing ? 'Pause' : 'Play'}
      </button>
      <input
        type="range"
        min={0}
        max={SLIDER_STEPS}
        step="any"
        value={positionRef.current}
        aria-label="Year"
        aria-valuetext={label}
        onChange={(event) => {
          setPlaying(false);
          positionRef.current = Number(event.target.value);
          onYearChange(yearAt(positionRef.current, range));
        }}
      />
      <output className="time-bar-year">{label}</output>
      <button
        type="button"
        className="text-button"
        aria-label="Close the time slider"
        onClick={onClose}
      >
        ×
      </button>
    </section>
  );
}
