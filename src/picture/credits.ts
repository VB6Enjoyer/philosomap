/** Credits for the portraits in a picture, which leaves the site and its links to them behind. */
import { PUBLIC_DOMAIN_LICENSES, licenseLabel } from '../data/imageLicense.ts';
import type { PortraitSource } from '../data/schema.ts';

export interface CreditedPortrait {
  /** Whom it shows. */
  name: string;
  portrait: PortraitSource;
}

/**
 * The credits that Creative Commons licences ask for; those in the public
 * domain need none. Empty when there is nothing to credit.
 */
export function creditText(portraits: readonly CreditedPortrait[]): string {
  const credited = portraits.filter(({ portrait }) => needsCredit(portrait));
  if (credited.length === 0) return '';
  const credits = credited.map(
    ({ name, portrait }) => `${name}: ${portrait.credit}, ${licenseLabel(portrait.license)}`,
  );
  return `Portraits, cropped, from Wikimedia Commons. ${credits.join('; ')}. Licences at creativecommons.org/licenses; the rest are in the public domain.`;
}

function needsCredit({ license }: PortraitSource): boolean {
  return !(PUBLIC_DOMAIN_LICENSES as readonly string[]).includes(license);
}
