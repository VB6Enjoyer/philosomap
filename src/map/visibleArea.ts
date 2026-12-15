export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * The part of `container` left free by panels drawn over it (the drawer, the
 * controls), relative to the container's top-left corner. For each panel it keeps
 * the largest strip beside it: left of a drawer docked on the right, above a
 * bottom sheet, below or right of the controls depending on which is bigger.
 */
export function visibleArea(container: Rect, obstacles: readonly (Rect | null)[]): Rect {
  let area: Rect = { left: 0, top: 0, width: container.width, height: container.height };
  for (const obstacle of obstacles) {
    if (!obstacle) continue;
    // Fields are read one by one: DOMRect keeps them in getters, which spreading would skip.
    const relative = {
      left: obstacle.left - container.left,
      top: obstacle.top - container.top,
      width: obstacle.width,
      height: obstacle.height,
    };
    area = largestPartBeside(area, relative);
  }
  return area;
}

/** `rect` shrunk by the given margins, never below zero size. */
export function inset(
  rect: Rect,
  margins: { top: number; right: number; bottom: number; left: number },
): Rect {
  return {
    left: rect.left + margins.left,
    top: rect.top + margins.top,
    width: Math.max(rect.width - margins.left - margins.right, 0),
    height: Math.max(rect.height - margins.top - margins.bottom, 0),
  };
}

function largestPartBeside(area: Rect, obstacle: Rect): Rect {
  const right = area.left + area.width;
  const bottom = area.top + area.height;
  const obstacleRight = obstacle.left + obstacle.width;
  const obstacleBottom = obstacle.top + obstacle.height;
  const overlaps =
    obstacle.left < right &&
    obstacleRight > area.left &&
    obstacle.top < bottom &&
    obstacleBottom > area.top;
  if (!overlaps) return area;

  const parts: Rect[] = [
    { ...area, width: obstacle.left - area.left },
    { ...area, left: obstacleRight, width: right - obstacleRight },
    { ...area, height: obstacle.top - area.top },
    { ...area, top: obstacleBottom, height: bottom - obstacleBottom },
  ];
  return parts.reduce((best, part) => (size(part) > size(best) ? part : best));
}

function size(rect: Rect): number {
  return Math.max(rect.width, 0) * Math.max(rect.height, 0);
}
