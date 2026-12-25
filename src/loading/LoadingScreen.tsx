import { loadingText, type LoadingStage } from './progress.ts';

/**
 * Covers the page until the map is drawn. index.html holds a copy of this
 * markup, shown before the app's code arrives; keep the two alike.
 */
export function LoadingScreen({ loading }: { loading: LoadingStage }) {
  const { label, percent } = loadingText(loading);
  return (
    <div className="loading">
      <p>{label}</p>
      <div
        className="loading-bar"
        role="progressbar"
        aria-label="Loading the map"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? undefined}
        aria-valuetext={label}
      >
        <div style={{ transform: `scaleX(${(percent ?? 0) / 100})` }} />
      </div>
    </div>
  );
}
