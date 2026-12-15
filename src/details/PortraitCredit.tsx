import type { Thinker } from '../data/schema.ts';

const LICENSE_LABELS = { 'public-domain': 'public domain', cc0: 'CC0' } as const;

interface PortraitCreditProps {
  image: NonNullable<Thinker['image']>;
}

/** Who made the portrait and under what terms, linking to the file's source page. */
export function PortraitCredit({ image }: PortraitCreditProps) {
  return (
    <p className="portrait-credit">
      Portrait: {image.credit} ({LICENSE_LABELS[image.license]},{' '}
      <a href={image.source} target="_blank" rel="noreferrer">
        source
      </a>
      )
    </p>
  );
}
