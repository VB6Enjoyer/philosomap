import { useState } from 'react';
import type { MapThinker } from '../data/schema.ts';
import { portraitUrl, reportBrokenPortrait } from '../map/portrait.ts';

interface PortraitProps {
  thinker: Pick<MapThinker, 'name' | 'image'>;
  /** Behind the initials shown when there is no portrait, or it cannot be shown. */
  color: string;
  /** Address of the portrait or initials; the full size unless told otherwise. */
  urlOf?: typeof portraitUrl;
}

export function Portrait({ thinker, color, urlOf = portraitUrl }: PortraitProps) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const url = urlOf(thinker, color);
  const src = url === brokenUrl ? urlOf({ name: thinker.name }, color) : url;
  const showInitials = () => {
    if (brokenUrl === url) return;
    reportBrokenPortrait(url);
    setBrokenUrl(url);
  };
  return <img className="portrait" src={src} alt="" loading="lazy" onError={showInitials} />;
}
