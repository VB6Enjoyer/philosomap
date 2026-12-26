import { BUTTON_ZOOM_IN, BUTTON_ZOOM_OUT, type CameraMove } from './cameraKeys.ts';

const BUTTONS: { label: string; sign: string; move: CameraMove | 'reset' }[] = [
  { label: 'Zoom in', sign: '+', move: BUTTON_ZOOM_IN },
  { label: 'Zoom out', sign: '−', move: BUTTON_ZOOM_OUT },
  { label: 'Show the whole map', sign: '⤢', move: 'reset' },
];

/** Buttons at the corner of the map, for readers without a wheel, or for whom pinching is hard. */
export function ZoomButtons({ onMove }: { onMove: (move: CameraMove | 'reset') => void }) {
  return (
    <div className="zoom-buttons" role="group" aria-label="Zoom">
      {BUTTONS.map(({ label, sign, move }) => (
        <button
          key={label}
          type="button"
          title={label}
          aria-label={label}
          onClick={() => onMove(move)}
        >
          {sign}
        </button>
      ))}
    </div>
  );
}
