/** Reads file metadata from Wikimedia Commons. */
import { getJson, type HttpOptions } from '../wikimedia/http.ts';
import { imageQuerySchema, type ImageInfo } from './imageInfo.ts';

const API_URL = 'https://commons.wikimedia.org/w/api.php';
/** Wide enough for the drawer's portrait on a high-density screen; Commons scales it. */
export const THUMBNAIL_WIDTH = 256;

/**
 * Commons' metadata for `File:<fileName>`, with a thumbnail URL
 * {@link THUMBNAIL_WIDTH} pixels wide. Throws if the file does not exist.
 */
export async function fetchImageInfo(fileName: string, options?: HttpOptions): Promise<ImageInfo> {
  const url = new URL(API_URL);
  url.search = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    prop: 'imageinfo',
    iiprop: 'url|mime|extmetadata',
    iiurlwidth: String(THUMBNAIL_WIDTH),
    iiextmetadatafilter: 'License|LicenseShortName|Artist|Credit|ObjectName',
    titles: `File:${fileName}`,
  }).toString();

  const [page] = imageQuerySchema.parse(await getJson(url.toString(), options)).query.pages;
  const info = page?.imageinfo?.[0];
  if (!page || page.missing || !info) throw new Error(`Commons has no file named "${fileName}".`);
  return info;
}
