/**
 * Reading Wikimedia Commons file metadata (the API's `imageinfo` with
 * `extmetadata`) to decide whether a portrait may enter the dataset and how to
 * credit it. Only public-domain and CC0 files qualify.
 */
import { z } from 'zod';
import type { IMAGE_LICENSES } from '../../src/data/schema.ts';

type ImageLicense = (typeof IMAGE_LICENSES)[number];

const metadataField = z.object({ value: z.string() }).optional();

const imageInfoSchema = z.object({
  thumburl: z.url(),
  descriptionurl: z.url(),
  extmetadata: z
    .object({
      License: metadataField,
      LicenseShortName: metadataField,
      Artist: metadataField,
      Credit: metadataField,
      ObjectName: metadataField,
    })
    .default({}),
});

/** The response of `action=query&prop=imageinfo&formatversion=2` for one title. */
export const imageQuerySchema = z.object({
  query: z.object({
    pages: z
      .array(
        z.object({
          title: z.string(),
          missing: z.boolean().optional(),
          imageinfo: z.array(imageInfoSchema).optional(),
        }),
      )
      .min(1),
  }),
});

export type ImageInfo = z.infer<typeof imageInfoSchema>;
type ExtMetadata = ImageInfo['extmetadata'];

const MAX_CREDIT_LENGTH = 200;

/** Commons' machine-readable license codes that we accept. */
const ACCEPTED_LICENSES: Record<string, ImageLicense> = {
  pd: 'public-domain',
  cc0: 'cc0',
};

/** Our license value for a free file, or undefined if Commons lists any other license. */
export function freeLicense(metadata: ExtMetadata): ImageLicense | undefined {
  const code = metadata.License?.value.trim().toLowerCase();
  return code ? ACCEPTED_LICENSES[code] : undefined;
}

/** A human-readable name for the file's license, for error messages. */
export function licenseName(metadata: ExtMetadata): string {
  return metadata.LicenseShortName?.value ?? metadata.License?.value ?? 'unknown';
}

/**
 * Who made the image, as plain text: the artist, then the photographer or
 * uploader Commons credits. Not legally needed for free files, but fair.
 */
export function creditLine(metadata: ExtMetadata): string {
  const artist = plainText(metadata.Artist?.value ?? '');
  const credit = plainText(metadata.Credit?.value ?? '');
  const parts = [artist, credit === artist ? '' : credit].filter(Boolean);
  const line =
    parts.join('; ') || plainText(metadata.ObjectName?.value ?? '') || 'Wikimedia Commons';
  return line.length > MAX_CREDIT_LENGTH ? `${line.slice(0, MAX_CREDIT_LENGTH - 1)}…` : line;
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/** Strips HTML tags and decodes the common entities. Commons metadata is HTML. */
export function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (entity, code: string) => {
      if (code.startsWith('#x') || code.startsWith('#X')) {
        return String.fromCodePoint(Number.parseInt(code.slice(2), 16));
      }
      if (code.startsWith('#')) return String.fromCodePoint(Number(code.slice(1)));
      return ENTITIES[code.toLowerCase()] ?? entity;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/** "File:Bust of Plato.jpg", "Bust_of_Plato.jpg" → "Bust of Plato.jpg". */
export function normalizeFileName(name: string): string {
  return name
    .replace(/^file:/i, '')
    .replaceAll('_', ' ')
    .trim();
}

/** File extension for a downloaded image, from its Content-Type; undefined if not allowed. */
export function extensionFor(contentType: string | null): 'jpg' | 'png' | 'webp' | undefined {
  const type = contentType?.split(';')[0]?.trim().toLowerCase();
  if (type === 'image/jpeg') return 'jpg';
  if (type === 'image/png') return 'png';
  if (type === 'image/webp') return 'webp';
  return undefined;
}
