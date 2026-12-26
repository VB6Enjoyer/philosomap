import { landPath, linePath } from '../../map/geography.ts';

/** The world's coastlines and today's borders, as SVG path data in map units. */
export interface WorldOutline {
  land: string;
  borders: string;
}

/** Downloads the outlines, which only this game and the geography layout need. */
export async function fetchWorldOutline(): Promise<WorldOutline> {
  const [{ default: land }, { default: borders }] = await Promise.all([
    import('../../../data/geo/land.json'),
    import('../../../data/geo/borders.json'),
  ]);
  return { land: landPath(land.rings), borders: borders.lines.map(linePath).join('') };
}
