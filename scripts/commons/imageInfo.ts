/**
 * Reading Wikimedia Commons file metadata (the API's `imageinfo` with
 * `extmetadata`) to decide whether a portrait may enter the dataset and how to
 * credit it. Public-domain, CC0, CC BY and CC BY-SA files qualify.
 */
import { z } from 'zod';
import { isImageLicense, type ImageLicense } from '../../src/data/imageLicense.ts';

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

/**
 * Our licence value for a file we may use, or undefined if Commons lists any
 * other licence. Commons calls the public domain `pd`; CC codes are ours too.
 */
export function freeLicense(metadata: ExtMetadata): ImageLicense | undefined {
  const code = metadata.License?.value.trim().toLowerCase();
  if (!code) return undefined;
  if (code === 'pd') return 'public-domain';
  return isImageLicense(code) ? code : undefined;
}

/** A human-readable name for the file's license, for error messages. */
export function licenseName(metadata: ExtMetadata): string {
  return metadata.LicenseShortName?.value ?? metadata.License?.value ?? 'unknown';
}

/**
 * Who made the image, as plain text: the artist, then the photographer or
 * holder Commons credits. Not legally needed for public-domain files, but fair;
 * CC BY and CC BY-SA files must name their author, which Commons keeps in Artist.
 * Commons' title for the file is no fallback: it is usually the sitter's name,
 * which would read as the author's.
 */
export function creditLine(metadata: ExtMetadata): string {
  const artist = cleanCredit(metadata.Artist?.value ?? '');
  const credit = cleanCredit(metadata.Credit?.value ?? '');
  const parts = [artist, isNameLike(credit) && credit !== artist ? credit : ''].filter(Boolean);
  const line = parts.join('; ') || 'Wikimedia Commons';
  return line.length > MAX_CREDIT_LENGTH ? `${line.slice(0, MAX_CREDIT_LENGTH - 1)}…` : line;
}

/*
 * Commons' Credit field is free text: often a photographer or a museum, as
 * often a provenance note, a link or a stock phrase. Only a short phrase that
 * starts with a capital, holds no colon and is no stock phrase is kept, so the
 * credit reads as a name.
 */
const MAX_CREDIT_NAME_LENGTH = 40;
const STOCK_CREDIT_PATTERN =
  /^(own work|self-scanned|self-made\b.*|unknown source|transferred from .*|scan(ned)?\b.*|cropped\b.*|from .*|source\b.*|official\b.*|google\b.*|this file .*)$/i;
const STARTS_WITH_CAPITAL_PATTERN = /^[\p{Lu}\p{Lo}]/u;

function isNameLike(text: string): boolean {
  return (
    text.length <= MAX_CREDIT_NAME_LENGTH &&
    STARTS_WITH_CAPITAL_PATTERN.test(text) &&
    !text.includes(':') &&
    !STOCK_CREDIT_PATTERN.test(text)
  );
}

/* Commons repeats a label in a hidden span for machine readers. */
const HIDDEN_SPAN_PATTERN = /<span style="display: ?none;?">.*?<\/span>/g;
/* An author given only as a link to their Commons user page is named by it. */
const USER_PAGE_URL_PATTERN = /https:\/\/commons\.wikimedia\.org\/wiki\/User:([^\s/?#]+)/g;
const URL_PATTERN = /\b(?:https?:\/\/|www\.)\S+/gi;
const FILE_NAME_PATTERN = /\b(?:File:)?\S+\.(?:jpe?g|png|tiff?|gif|svg)\b/gi;
const NOISE_PATTERN = /\[\d+\]|\( talk \)|\buser:/gi;
const UPLOADER_PATTERN = /^The original uploader was (.+) at (.+ Wikipedia)\.?$/;
const SPACE_BEFORE_PUNCTUATION_PATTERN = /\s+([.,;:)])/g;
const EDGE_PUNCTUATION_PATTERN = /^[\s,;:–—-]+|[\s,;:–—-]+$/g;

/** Plain text without hidden labels, links, file names or footnote marks. */
function cleanCredit(html: string): string {
  return plainText(html.replace(HIDDEN_SPAN_PATTERN, ''))
    .replace(USER_PAGE_URL_PATTERN, (_url, user: string) =>
      decodeURIComponent(user).replace(/_/g, ' '),
    )
    .replace(URL_PATTERN, ' ')
    .replace(FILE_NAME_PATTERN, ' ')
    .replace(NOISE_PATTERN, ' ')
    .replace(/\s+/g, ' ')
    .replace(SPACE_BEFORE_PUNCTUATION_PATTERN, '$1')
    .replace(/\(\s+/g, '(')
    .replace(/ derivative work: /g, ', derivative work by ')
    .replace(EDGE_PUNCTUATION_PATTERN, '')
    .replace(UPLOADER_PATTERN, '$1 at $2');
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
