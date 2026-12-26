import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import type { Coordinates } from '../../data/schema.ts';
import { UNITS_PER_DEGREE } from '../../map/geography.ts';
import {
  coordinatesAt,
  fitting,
  onMap,
  pan,
  reveal,
  spotOf,
  viewOf,
  wholeWorld,
  zoomAt,
  type Camera,
  type Spot,
} from './camera.ts';
import { formatCoordinates } from './guessr.ts';
import type { WorldOutline } from './outline.ts';

const BUTTON_ZOOM = 2;
const WHEEL_ZOOM = 1.25;
/** Arrow keys move the pin by this share of the map's width. */
const KEY_STEP = 1 / 40;
/** A pointer that moves more pixels than this drags the map instead of placing the pin. */
const MIN_DRAG_PX = 6;

const ARROWS: Record<string, Spot> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

interface WorldMapProps {
  outline: WorldOutline;
  pin: Coordinates | null;
  /** Lets the player place the pin. */
  onPin?: (pin: Coordinates) => void;
  /** Where the pin should have been, with its name. */
  answer?: { coordinates: Coordinates; name: string };
}

/** A map of the world to point at: it zooms and drags, and the arrow keys move the pin. */
export function WorldMap({ outline, pin, onPin, answer }: WorldMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const [camera, setCamera] = useCamera(box, pin, answer?.coordinates);
  const gestures = useGestures(box, setCamera, (spot) =>
    onPin?.(onMap(coordinatesAt(spot, camera))),
  );

  const onKeyDown = (event: KeyboardEvent) => {
    const arrow = ARROWS[event.key];
    if (arrow && onPin) {
      const from = pin ?? camera.centre;
      const { width } = viewOf(camera);
      const step = pin ? width * KEY_STEP : 0;
      const next = onMap({ lat: from.lat - arrow.y * step, lon: from.lon + arrow.x * step });
      onPin(next);
      setCamera((current) => reveal(current, next));
    } else if (event.key === '+' || event.key === '=') {
      setCamera((current) => zoomAt(current, BUTTON_ZOOM, pin ? spotOf(pin, current) : undefined));
    } else if (event.key === '-') {
      setCamera((current) => zoomAt(current, 1 / BUTTON_ZOOM));
    } else {
      return;
    }
    event.preventDefault();
  };

  const { west, north, width, height } = viewOf(camera);
  const viewBox = [west, -north, width, height].map((degrees) => degrees * UNITS_PER_DEGREE);
  const description = answer
    ? `World map with your pin and ${answer.name}`
    : 'World map. The arrow keys move the pin; plus and minus zoom.';
  return (
    <div className="world-map">
      <div
        ref={box}
        className="world-map-view"
        // Keys that move a pin are not for a screen reader to take as its own.
        role={onPin ? 'application' : 'img'}
        aria-label={description}
        tabIndex={onPin ? 0 : undefined}
        onKeyDown={onPin && onKeyDown}
        {...gestures}
      >
        <svg viewBox={viewBox.join(' ')} preserveAspectRatio="none" aria-hidden="true">
          {/* Map units have north up, and SVG has it down. */}
          <g transform="scale(1 -1)">
            <path className="world-land" d={outline.land} />
            <path className="world-borders" d={outline.borders} />
            {pin && answer && (
              <path className="world-miss" d={lineBetween(pin, answer.coordinates)} />
            )}
          </g>
        </svg>
        {answer && (
          <Pin at={answer.coordinates} camera={camera} kind="answer" label={answer.name} />
        )}
        {pin && <Pin at={pin} camera={camera} kind="guess" label={answer ? 'You' : ''} />}
      </div>
      <div className="world-map-zoom">
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() =>
            setCamera((current) =>
              zoomAt(current, BUTTON_ZOOM, pin ? spotOf(pin, current) : undefined),
            )
          }
        >
          +
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => setCamera((current) => zoomAt(current, 1 / BUTTON_ZOOM))}
        >
          −
        </button>
      </div>
      {onPin && (
        <p role="status" className="games-note">
          {pin ? `Pin at ${formatCoordinates(pin)}` : 'No pin yet'}
        </p>
      )}
    </div>
  );
}

interface PinProps {
  at: Coordinates;
  camera: Camera;
  kind: 'guess' | 'answer';
  label: string;
}

function Pin({ at, camera, kind, label }: PinProps) {
  const { x, y } = spotOf(at, camera);
  if (x < 0 || x > 1 || y < 0 || y > 1) return null;
  return (
    <span
      className={`world-pin world-pin-${kind}${x > 0.6 ? ' is-label-left' : ''}`}
      style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
    >
      {label && <span>{label}</span>}
    </span>
  );
}

function lineBetween(from: Coordinates, to: Coordinates): string {
  const [start, end] = [from, to].map(
    ({ lat, lon }) => `${lon * UNITS_PER_DEGREE} ${lat * UNITS_PER_DEGREE}`,
  );
  return `M${start}L${end}`;
}

type SetCamera = (change: (camera: Camera) => Camera) => void;

/** The camera, kept to the shape of the map on the page; it opens on the pin and the answer. */
function useCamera(
  box: RefObject<HTMLDivElement | null>,
  pin: Coordinates | null,
  answer: Coordinates | undefined,
) {
  const [camera, setCamera] = useState(() => wholeWorld(1));
  const opensOn = useRef(pin && answer ? { pin, answer } : null);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    let isFirst = true;
    const observer = new ResizeObserver(() => fit());
    const fit = () => {
      const { width, height } = element.getBoundingClientRect();
      if (height === 0) return;
      const ratio = width / height;
      const start = opensOn.current;
      const opening = isFirst;
      isFirst = false;
      setCamera((current) => {
        if (opening) return start ? fitting(start.pin, start.answer, ratio) : wholeWorld(ratio);
        return zoomAt({ ...current, ratio }, 1);
      });
    };
    fit();
    observer.observe(element);
    return () => observer.disconnect();
  }, [box]);
  return [camera, setCamera] as const;
}

/** Tapping, dragging, pinching and the wheel. */
function useGestures(
  box: RefObject<HTMLDivElement | null>,
  setCamera: SetCamera,
  onTap: (spot: Spot) => void,
) {
  const pointers = useRef(new Map<number, Spot>());
  const travelled = useRef(0);

  const spotIn = ({ clientX, clientY }: { clientX: number; clientY: number }): Spot => {
    const { left, top, width, height } = box.current!.getBoundingClientRect();
    return { x: (clientX - left) / width, y: (clientY - top) / height };
  };

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    // React's own wheel listeners cannot keep the page from scrolling.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? WHEEL_ZOOM : 1 / WHEEL_ZOOM;
      const { left, top, width, height } = element.getBoundingClientRect();
      const spot = { x: (event.clientX - left) / width, y: (event.clientY - top) / height };
      setCamera((camera) => zoomAt(camera, factor, spot));
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [box, setCamera]);

  const lift = (event: PointerEvent) => pointers.current.delete(event.pointerId);
  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      if (pointers.current.size === 0) travelled.current = 0;
      pointers.current.set(event.pointerId, spotIn(event));
    },
    onPointerMove: (event: PointerEvent) => {
      const before = pointers.current.get(event.pointerId);
      if (!before) return;
      const now = spotIn(event);
      travelled.current += Math.hypot(event.movementX, event.movementY);
      const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
      if (!other && travelled.current < MIN_DRAG_PX) return;
      pointers.current.set(event.pointerId, now);
      if (other) {
        travelled.current = Infinity;
        const factor = gap(now, other) / Math.max(gap(before, other), Number.EPSILON);
        const middle = { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 };
        setCamera((camera) => zoomAt(camera, factor, middle));
      } else {
        setCamera((camera) => pan(camera, { x: now.x - before.x, y: now.y - before.y }));
      }
    },
    onPointerUp: (event: PointerEvent) => {
      if (!lift(event) || pointers.current.size > 0) return;
      if (travelled.current < MIN_DRAG_PX) onTap(spotIn(event));
    },
    onPointerCancel: lift,
  };
}

function gap(one: Spot, other: Spot): number {
  return Math.hypot(one.x - other.x, one.y - other.y);
}
