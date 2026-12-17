import { describe, expect, it, vi } from 'vitest';
import { supportsWebGl2 } from './webgl.ts';

function canvasWith(context: unknown) {
  return () => ({ getContext: () => context }) as never;
}

describe('supportsWebGl2', () => {
  it('is false when the browser gives no WebGL 2 context', () => {
    expect(supportsWebGl2(canvasWith(null))).toBe(false);
  });

  it('is true when the browser gives a WebGL 2 context', () => {
    expect(supportsWebGl2(canvasWith({ getExtension: () => null }))).toBe(true);
  });

  it('releases the context it made to check', () => {
    const loseContext = vi.fn();
    supportsWebGl2(canvasWith({ getExtension: () => ({ loseContext }) }));
    expect(loseContext).toHaveBeenCalledOnce();
  });
});
