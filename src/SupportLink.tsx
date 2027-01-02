/** The editor's Ko-fi page. */
export const SUPPORT_URL = 'https://ko-fi.com/vb6enjoyer';
/** Ko-fi's logo, kept with the site so that showing it asks nothing of Ko-fi. */
export const KOFI_LOGO = '/ko-fi-logo.png';
const SUPPORT_LABEL = 'Support the editor on Ko-fi';

/**
 * Ko-fi's logo at the corner of the map, which leads to the Ko-fi page. Ko-fi's own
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
      <img src={KOFI_LOGO} alt="" width={161} height={130} />
    </a>
  );
}
