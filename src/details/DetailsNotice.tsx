import type { DetailsState } from './useDetails.ts';

/** Stands in for the drawer's text while it loads, or says why it could not. */
export function DetailsNotice({ details }: { details: DetailsState }) {
  if (details.status === 'loading')
    return <p className="details-notice">Loading the description…</p>;
  if (details.status === 'failed') {
    return (
      <p className="details-notice" role="alert">
        Could not load the description: {details.message}
      </p>
    );
  }
  return null;
}
