/** Takes portraits that cannot be shown off the text pages, with their captions. */
import { reportBrokenPortrait } from './map/portrait.ts';

export function removeBrokenPortraits(): void {
  for (const image of document.querySelectorAll<HTMLImageElement>('.portrait img')) {
    const remove = () => {
      reportBrokenPortrait(image.src);
      image.closest('.portrait')?.remove();
    };
    // It may have failed before this script ran.
    if (image.complete && image.naturalWidth === 0) remove();
    else image.addEventListener('error', remove, { once: true });
  }
}
