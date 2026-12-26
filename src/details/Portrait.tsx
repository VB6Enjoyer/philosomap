import { useState } from 'react';
import type { MapThinker } from '../data/schema.ts';
import { portraitUrl, reportBrokenPortrait } from '../map/portrait.ts';

interface PortraitProps {
  thinker: Pick<MapThinker, 'name' | 'image'>;
  /** Behind the initials shown when there is no portrait, or it cannot be shown. */
  color: string;
}

export function Portrait({ thinker, color }: PortraitProps) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const url = portraitUrl(thinker, color);
  const src = url === brokenUrl ? portraitUrl({ name: thinker.name }, color) : url;
  const showInitials = () => {
    if (brokenUrl === url) return;
    reportBrokenPortrait(url);
    setBrokenUrl(url);
  };
  return <img className="portrait" src={src} alt="" onError={showInitials} />;
}
