/** The editor's Ko-fi page. */
export const SUPPORT_URL = 'https://ko-fi.com/vb6enjoyer';
const SUPPORT_LABEL = 'Support the editor on Ko-fi';

/**
 * A small cup at the corner of the map that leads to the Ko-fi page. Ko-fi's own
 * button is not used: its script writes over a page that has already loaded, and
 * fetches fonts and images from other sites for every visitor.
 */
export function SupportLink() {
  return (
    <a
      className="support-link"
      href={SUPPORT_URL}
      target="_blank"
      rel="noreferrer"
      title={SUPPORT_LABEL}
      aria-label={SUPPORT_LABEL}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path className="support-cup" d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Z" />
        <path d="M16 9.5h1.5a2.5 2.5 0 0 1 0 5H16" />
      </svg>
    </a>
  );
}
