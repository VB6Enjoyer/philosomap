export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * The centre of the part of `container` not covered by `overlay` (the drawer),
 * relative to the container's top-left corner. Handles a panel docked on the
 * right (desktop) or along the bottom (phones).
 */
export function visibleCenter(container: Rect, overlay: Rect | null): { x: number; y: number } {
  const center = { x: container.width / 2, y: container.height / 2 };
  if (!overlay) return center;

  const coversFullHeight = overlay.top <= container.top;
  const coversFullWidth = overlay.left <= container.left;
  if (coversFullHeight && overlay.left > container.left) {
    return { x: (overlay.left - container.left) / 2, y: center.y };
  }
  if (coversFullWidth && overlay.top > container.top) {
    return { x: center.x, y: (overlay.top - container.top) / 2 };
  }
  return center;
}
