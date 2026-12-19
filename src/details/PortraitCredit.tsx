import { licenseLabel, licenseUrl } from '../data/imageLicense.ts';
import type { Thinker } from '../data/schema.ts';

interface PortraitCreditProps {
  image: NonNullable<Thinker['image']>;
}

/** Who made the portrait and under what terms, linking to its licence and the file's source page. */
export function PortraitCredit({ image }: PortraitCreditProps) {
  const label = licenseLabel(image.license);
  const deed = licenseUrl(image.license);
  return (
    <p className="portrait-credit">
      Portrait: {image.credit} (
      {deed ? (
        <a href={deed} target="_blank" rel="noreferrer license">
          {label}
        </a>
      ) : (
        label
      )}
      ,{' '}
      <a href={image.source} target="_blank" rel="noreferrer">
        source
      </a>
      )
    </p>
  );
}
