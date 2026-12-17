interface CheckedCanvas {
  getContext(
    contextId: 'webgl2',
  ): { getExtension(name: 'WEBGL_lose_context'): { loseContext(): void } | null } | null;
}

/**
 * Whether the browser will give the map the WebGL 2 context sigma draws with.
 * Browsers can withhold it even when they support it: when it is switched off
 * in their settings, blocked for privacy, or the graphics driver is blocklisted.
 * The context made to check is released at once, since browsers allow few.
 */
export function supportsWebGl2(
  createCanvas: () => CheckedCanvas = () => document.createElement('canvas'),
): boolean {
  const context = createCanvas().getContext('webgl2');
  if (!context) return false;
  context.getExtension('WEBGL_lose_context')?.loseContext();
  return true;
}
