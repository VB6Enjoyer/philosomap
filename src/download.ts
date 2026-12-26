/** Long enough for any browser to have started reading the file. */
const RELEASE_DELAY_MS = 60_000;

/** Saves `file` to the reader's device, as following a download link does. */
export function downloadFile(file: Blob, name: string): void {
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  window.setTimeout(() => URL.revokeObjectURL(url), RELEASE_DELAY_MS);
}
