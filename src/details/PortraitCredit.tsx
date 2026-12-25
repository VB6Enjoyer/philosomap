import { licenseLabel, licenseUrl } from '../data/imageLicense.ts';
import type { PortraitSource } from '../data/schema.ts';

interface PortraitCreditProps {
  portrait: PortraitSource;
}

/** Who made the portrait and under what terms, linking to its licence and the file's source page. */
export function PortraitCredit({ portrait }: PortraitCreditProps) {
  const label = licenseLabel(portrait.license);
  const deed = licenseUrl(portrait.license);
  return (
    <p className="portrait-credit">
      Portrait: {portrait.credit} (
      {deed ? (
        <a href={deed} target="_blank" rel="noreferrer license">
          {label}
        </a>
      ) : (
        label
      )}
      ,{' '}
      <a href={portrait.source} target="_blank" rel="noreferrer">
        source
      </a>
      )
    </p>
  );
}
