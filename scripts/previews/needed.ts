/**
 * Whether a build has a use for the preview images. Pages name them at the live
 * site's address (see siteOrigin.ts), so those drawn for one of Vercel's branch
 * deployments would never be shown, and drawing them is the longest step of a build.
 */
export function needsPreviewImages(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL_ENV !== 'preview';
}
