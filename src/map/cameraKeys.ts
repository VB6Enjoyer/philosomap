/** The keys that move the map, for readers who use no mouse or touch screen. */

/** Pixels an arrow key moves the map. */
const PAN_STEP = 80;
/** How much of the map each press of plus leaves in view, as a share of its width. */
const ZOOM_STEP = 0.8;

export interface CameraMove {
  /** Pixels to look further right and down. */
  right: number;
  down: number;
  /** Multiplies the width of the map in view; below 1 zooms in. */
  zoom: number;
}

const STILL: CameraMove = { right: 0, down: 0, zoom: 1 };
const ZOOM_IN = { ...STILL, zoom: ZOOM_STEP };
const ZOOM_OUT = { ...STILL, zoom: 1 / ZOOM_STEP };

const MOVES: Readonly<Record<string, CameraMove | 'reset'>> = {
  ArrowLeft: { ...STILL, right: -PAN_STEP },
  ArrowRight: { ...STILL, right: PAN_STEP },
  ArrowUp: { ...STILL, down: -PAN_STEP },
  ArrowDown: { ...STILL, down: PAN_STEP },
  '+': ZOOM_IN,
  // Plus without Shift, on many keyboards.
  '=': ZOOM_IN,
  '-': ZOOM_OUT,
  '0': 'reset',
};

/** What a key, as `KeyboardEvent.key` names it, does to the map: a move, back to all of it, or nothing. */
export function cameraKey(key: string): CameraMove | 'reset' | null {
  return Object.hasOwn(MOVES, key) ? MOVES[key]! : null;
}
