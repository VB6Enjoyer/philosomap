/** Where opening the map stands, as the loading screen tells it. */
export type LoadingStage =
  /** The map data is downloading; `share` runs from 0 to 1, or is null while unknown. */
  | { stage: 'downloading'; share: number | null }
  /** The data is here and the map is being drawn, which cannot be measured. */
  | { stage: 'drawing' };

export interface LoadingText {
  label: string;
  /** How full the bar is, in whole percent; null when that is unknown. */
  percent: number | null;
}

export function loadingText(loading: LoadingStage): LoadingText {
  if (loading.stage === 'drawing') return { label: 'Drawing the map…', percent: 100 };
  const percent = loading.share === null ? null : Math.floor(loading.share * 100);
  return {
    label: percent === null ? 'Loading the map…' : `Loading the map… ${percent}%`,
    percent,
  };
}
