import type { GraphIndex } from '../data/graphIndex.ts';
import type { MapThinker } from '../data/schema.ts';
import { Portrait } from '../details/Portrait.tsx';
import { eraColorIn, type Palette } from '../map/palettes.ts';
import { mapPortraitUrl, portraitUrl } from '../map/portrait.ts';
import { useMapLook } from '../map/useMapLook.ts';

interface ThinkerFaceProps {
  index: GraphIndex;
  thinker: MapThinker;
  /** Drawn large, so that the small copy of the portrait would be blurred. */
  isLarge?: boolean;
}

/** A thinker's portrait, or their initials where there is none or the player wants no images. */
export function ThinkerFace({ index, thinker, isLarge = false }: ThinkerFaceProps) {
  const { palette, portraits } = useMapLook();
  const { name, image } = thinker;
  return (
    <Portrait
      thinker={{ name, image: portraits ? image : undefined }}
      color={eraColorOf(index, thinker, palette)}
      urlOf={isLarge ? portraitUrl : mapPortraitUrl}
    />
  );
}

export function eraColorOf(
  { eraOrder }: Pick<GraphIndex, 'eraOrder'>,
  { eras }: Pick<MapThinker, 'eras'>,
  palette: Palette,
): string {
  return eraColorIn(palette, eraOrder.get(eras[0] ?? '') ?? 0);
}
