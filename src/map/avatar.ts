/** Placeholder portraits: the thinker's initials on a coloured disc, as an SVG data URL. */

const AVATAR_SIZE = 128;
const MAX_INITIALS = 2;
const LIGHT_TEXT = '#ffffff';
const DARK_TEXT = '#000000';
/** Relative luminance (WCAG 2) above which white text has less than 3:1 contrast. */
const MAX_LUMINANCE_UNDER_WHITE = 0.3;

/**
 * "Zeno of Elea" → "ZE", "Plato" → "P". Lowercase particles (of, y, von…) are
 * skipped, so only the capitalized parts of the name count.
 */
export function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const capitalized = words.filter((word) => {
    const first = Array.from(word)[0] ?? '';
    return first !== first.toLowerCase();
  });
  const significant = capitalized.length > 0 ? capitalized : words;
  const picked =
    significant.length > 1 ? [significant[0], significant[significant.length - 1]] : significant;
  return picked
    .slice(0, MAX_INITIALS)
    .map((word) => Array.from(word ?? '')[0] ?? '')
    .join('')
    .toUpperCase();
}

export function avatarDataUrl(text: string, backgroundColor: string): string {
  const half = AVATAR_SIZE / 2;
  const fontSize = text.length > 1 ? 52 : 64;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${AVATAR_SIZE}" height="${AVATAR_SIZE}">` +
    `<circle cx="${half}" cy="${half}" r="${half}" fill="${escapeXml(backgroundColor)}"/>` +
    `<text x="50%" y="50%" dy="0.35em" text-anchor="middle" fill="${textColorOn(backgroundColor)}" ` +
    `font-family="Georgia, 'Times New Roman', serif" font-size="${fontSize}">${escapeXml(text)}</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** White, or black on a disc too light for it, as some colour-blind and grayscale ones are. */
export function textColorOn(background: string): string {
  const value = Number.parseInt(background.slice(1), 16);
  const [red, green, blue] = [value >> 16, (value >> 8) & 255, value & 255].map((channel) => {
    const share = channel / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance > MAX_LUMINANCE_UNDER_WHITE ? DARK_TEXT : LIGHT_TEXT;
}

function escapeXml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
