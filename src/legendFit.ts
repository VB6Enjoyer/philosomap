/**
 * Keeps the legend, anchored to the bottom left of the map, from growing up
 * behind the controls above it on short windows.
 */
import { useLayoutEffect, useState, type RefObject } from 'react';

/** Space kept between the controls and the top of the legend. */
export const LEGEND_GAP_PX = 12;
/** Below this, the legend would show a line or two at most, so it is hidden instead. */
export const MIN_LEGEND_HEIGHT_PX = 80;

/**
 * The tallest the legend may be without reaching the controls, or null when
 * there is too little room to show it at all.
 *
 * @param controlsBottom Bottom edge of the controls, in pixels from the top of the map.
 * @param legendBottom Bottom edge of the legend, in the same frame.
 */
export function legendMaxHeight(controlsBottom: number, legendBottom: number): number | null {
  const room = Math.floor(legendBottom - controlsBottom - LEGEND_GAP_PX);
  return room >= MIN_LEGEND_HEIGHT_PX ? room : null;
}

/**
 * The legend's height limit (see `legendMaxHeight`), measured again whenever
 * the controls or the map change size: when a panel opens or the window is
 * resized. Undefined until first measured.
 */
export function useLegendMaxHeight(
  controlsRef: RefObject<HTMLElement | null>,
  legendRef: RefObject<HTMLElement | null>,
): number | null | undefined {
  const [maxHeight, setMaxHeight] = useState<number | null>();

  useLayoutEffect(() => {
    const controls = controlsRef.current;
    const legend = legendRef.current;
    // The map's frame, not the legend's offsetParent, which is null while the legend is hidden.
    const frame = legend?.parentElement;
    if (!controls || !legend || !frame) return;

    const measure = () => {
      const frameBox = frame.getBoundingClientRect();
      const legendBottom = frameBox.height - parseFloat(getComputedStyle(legend).bottom);
      const controlsBottom = controls.getBoundingClientRect().bottom - frameBox.top;
      setMaxHeight(legendMaxHeight(controlsBottom, legendBottom));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(controls);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [controlsRef, legendRef]);

  return maxHeight;
}
