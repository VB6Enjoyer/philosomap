/** Where the site is served, for the full addresses that link previews need. */

/** The project's production domain on Vercel, used when building anywhere else. */
const DEFAULT_ORIGIN = 'https://philosomap-seven.vercel.app';
const HOST_PATTERN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;

/**
 * Vercel sets `VERCEL_PROJECT_PRODUCTION_URL` to the production domain during
 * its builds, so a custom domain is picked up without a code change.
 *
 * @throws Error when the variable is set to anything but a host name.
 */
export function siteOrigin(env: Record<string, string | undefined> = process.env): string {
  const host = env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!host) return DEFAULT_ORIGIN;
  if (!HOST_PATTERN.test(host)) {
    throw new Error(`VERCEL_PROJECT_PRODUCTION_URL is not a host name: ${JSON.stringify(host)}`);
  }
  return `https://${host}`;
}
