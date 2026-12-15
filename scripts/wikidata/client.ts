/**
 * Fetches entities from Wikidata. Uses Special:EntityData rather than the API
 * endpoints: it is served from Wikimedia's cache, so it stays available when
 * the API rate-limits anonymous clients.
 */
import { getJson, type HttpOptions } from '../wikimedia/http.ts';
import { entityDataSchema, type WikidataEntity } from './entity.ts';

const ENTITY_DATA_URL = 'https://www.wikidata.org/wiki/Special:EntityData';

/**
 * The entity with this ID. A merged item redirects to the item it was merged
 * into, which is returned instead (its `id` then differs from the one asked for).
 */
export async function fetchEntity(id: string, options?: HttpOptions): Promise<WikidataEntity> {
  const data = entityDataSchema.parse(await getJson(`${ENTITY_DATA_URL}/${id}.json`, options));
  const entity = data.entities[id] ?? Object.values(data.entities)[0];
  if (!entity) throw new Error(`Wikidata returned no entity for ${id}`);
  return entity;
}
