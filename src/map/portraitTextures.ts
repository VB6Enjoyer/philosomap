import { TextureManager } from '@sigma/node-image';

/** Largest a portrait is drawn into the map's texture: a circle at its biggest needs no more. */
const MAP_TEXTURE_SIZE_PX = 128;

type FailureListener = (imageUrl: string) => void;

/**
 * Sigma's store of node images, which also tells when one cannot be shown: sigma
 * itself leaves such a node an empty disc and says nothing.
 */
export class PortraitTextures extends TextureManager {
  private readonly failureListeners = new Set<FailureListener>();

  constructor() {
    // Every portrait shares one texture; at the default 512 px each, a few
    // hundred need several 4096-pixel textures, too much memory for phones.
    super({ size: { mode: 'max', value: MAP_TEXTURE_SIZE_PX } });
  }

  /** @returns a function that stops the listener. */
  onFailure(listener: FailureListener): () => void {
    this.failureListeners.add(listener);
    return () => this.failureListeners.delete(listener);
  }

  override async registerImage(source: string): Promise<void> {
    // Sigma asks for the image of every node, also of those that have none.
    if (source === '') return;
    await super.registerImage(source);
    // Private, but there is no other way to ask; the package's version is pinned.
    if (this['imageStates'][source]?.status !== 'error') return;
    for (const listener of this.failureListeners) listener(source);
  }
}
