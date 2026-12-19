/**
 * The licences a portrait may have, and how to name and link them in its
 * credit. Public-domain and CC0 portraits carry no conditions; CC BY and
 * CC BY-SA ones must be credited with their licence, and keep it: they are not
 * covered by the Unlicense the rest of the dataset is released under. No zod
 * here, so the browser app can use it.
 */

/** Licences that keep no rights at all. */
export const PUBLIC_DOMAIN_LICENSES = ['public-domain', 'cc0'] as const;

/**
 * Creative Commons Attribution and Attribution-ShareAlike in any version, as
 * Wikimedia Commons codes them, ported versions included: `cc-by-4.0`,
 * `cc-by-sa-3.0`, `cc-by-sa-3.0-de`.
 */
const ATTRIBUTION_LICENSE_PATTERN = /^cc-by(-sa)?-(1\.0|2\.0|2\.5|3\.0|4\.0)(-[a-z]{2})?$/;

export type ImageLicense = (typeof PUBLIC_DOMAIN_LICENSES)[number] | `cc-by-${string}`;

export function isImageLicense(code: string): code is ImageLicense {
  return (
    (PUBLIC_DOMAIN_LICENSES as readonly string[]).includes(code) ||
    ATTRIBUTION_LICENSE_PATTERN.test(code)
  );
}

/** How a credit names the licence: `public domain`, `CC0`, `CC BY-SA 3.0 DE`. */
export function licenseLabel(license: ImageLicense): string {
  if (license === 'public-domain') return 'public domain';
  if (license === 'cc0') return 'CC0';
  return license
    .toUpperCase()
    .replace(/^CC-BY(-SA)?-/, (_, shareAlike) => (shareAlike ? 'CC BY-SA ' : 'CC BY '))
    .replace(/-([A-Z]{2})$/, ' $1');
}

/**
 * The licence's deed on creativecommons.org, which CC licences ask credits to
 * link to; null for the public domain, which has no single deed.
 */
export function licenseUrl(license: ImageLicense): string | null {
  if (license === 'public-domain') return null;
  if (license === 'cc0') return 'https://creativecommons.org/publicdomain/zero/1.0/';
  const [, shareAlike, version, port] = ATTRIBUTION_LICENSE_PATTERN.exec(license) ?? [];
  if (!version) return null;
  const kind = shareAlike ? 'by-sa' : 'by';
  return `https://creativecommons.org/licenses/${kind}/${version}/${port ? `${port.slice(1)}/` : ''}`;
}
