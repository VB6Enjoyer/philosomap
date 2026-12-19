/** Reads file metadata from Wikimedia Commons. */
import { getJson, type HttpOptions } from '../wikimedia/http.ts';
import { imageQuerySchema, type ImageInfo } from './imageInfo.ts';

const API_URL = 'https://commons.wikimedia.org/w/api.php';
/*
 * Commons serves thumbnails in fixed widths (…, 120, 250, 330, 500, …) and
 * rounds any other width up to the next, so both of these are steps.
 */
/** Wide enough for the drawer's and the pages' portrait on a high-density screen. */
export const THUMBNAIL_WIDTH = 250;
/** Enough for the circles on the map, which loads every portrait at once. */
export const MAP_THUMBNAIL_WIDTH = 120;

/**
 * Commons' metadata for `File:<fileName>`, with a thumbnail URL `width` pixels
 * wide. Throws if the file does not exist.
 */
export async function fetchImageInfo(
  fileName: string,
  width: number = THUMBNAIL_WIDTH,
  options?: HttpOptions,
): Promise<ImageInfo> {
  const url = new URL(API_URL);
  url.search = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    prop: 'imageinfo',
    iiprop: 'url|mime|extmetadata',
    iiurlwidth: String(width),
    iiextmetadatafilter: 'License|LicenseShortName|Artist|Credit',
    titles: `File:${fileName}`,
  }).toString();

  const [page] = imageQuerySchema.parse(await getJson(url.toString(), options)).query.pages;
  const info = page?.imageinfo?.[0];
  if (!page || page.missing || !info) throw new Error(`Commons has no file named "${fileName}".`);
  return info;
}
