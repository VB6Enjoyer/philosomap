/**
 * Turns Natural Earth's land polygons (public domain, naturalearthdata.com)
 * into the compact outline the geography layout draws behind the thinkers.
 */
import { z } from 'zod';

const pointSchema = z.tuple([z.number(), z.number()]).rest(z.number());
const ringSchema = z.array(pointSchema);
const geometrySchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('Polygon'), coordinates: z.array(ringSchema) }),
  z.object({ type: z.literal('MultiPolygon'), coordinates: z.array(z.array(ringSchema)) }),
]);
const landSchema = z.object({
  type: z.literal('FeatureCollection'),
  features: z.array(z.object({ geometry: geometrySchema })),
});

/** A tenth of a degree, about 10 km: finer than a coastline drawn a few pixels wide needs. */
const DEGREE_STEP = 0.1;
/** Land wholly south of this is Antarctica, where no thinker was born. */
const SOUTHERNMOST_LATITUDE = -60;

/**
 * Every ring of the land polygons as a flat list `[lon, lat, lon, lat, …]`,
 * rounded to a tenth of a degree, without Antarctica.
 *
 * @throws ZodError when the input is not a GeoJSON collection of polygons.
 */
export function landRings(geoJson: unknown): number[][] {
  const land = landSchema.parse(geoJson);
  return land.features
    .flatMap(({ geometry }) =>
      geometry.type === 'Polygon' ? geometry.coordinates : geometry.coordinates.flat(),
    )
    .filter((ring) => ring.some(([, lat]) => lat > SOUTHERNMOST_LATITUDE))
    .map(flattenRounded);
}

function flattenRounded(ring: z.infer<typeof ringSchema>): number[] {
  const flat: number[] = [];
  for (const [lon, lat] of ring) {
    const point = [round(lon), round(lat)] as const;
    const previous = flat.slice(-2);
    if (previous[0] === point[0] && previous[1] === point[1]) continue;
    flat.push(...point);
  }
  return flat;
}

function round(degrees: number): number {
  return Math.round(degrees / DEGREE_STEP) / (1 / DEGREE_STEP);
}
