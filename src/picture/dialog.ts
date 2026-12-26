/** Shows a picture drawn for the reader, to look at before they save, copy or share it. */
import { downloadFile } from '../download.ts';
import { button, element, openDialog } from '../dom.ts';

export interface Picture {
  /** What it is of, as the heading of the dialog. */
  heading: string;
  /** Without its extension. */
  fileName: string;
  /** Stands for the picture where it is not seen. */
  description: string;
  draw: () => Promise<Blob>;
}

/** Opens at once, and shows the picture when it is drawn. */
export function openPictureDialog({ heading, fileName, description, draw }: Picture): void {
  const status = element('p', { className: 'display-status', role: 'status' });
  const preview = element('div', { className: 'picture-preview' });
  const actions = element('div', { className: 'display-actions' });
  const done = button('Done', () => dialog.close());
  done.className = 'display-done';
  actions.append(done);
  const dialog = openDialog('picture-dialog', heading, [preview, status, actions]);
  const say = (message: string) => status.replaceChildren(message);

  say('Drawing the picture…');
  draw().then(
    (png) => {
      if (!dialog.isConnected) return;
      const url = URL.createObjectURL(png);
      dialog.addEventListener('close', () => URL.revokeObjectURL(url));
      preview.replaceChildren(element('img', { src: url, alt: description }));
      const file = new File([png], `${fileName}.png`, { type: png.type });
      actions.prepend(...fileActions(file, say));
      say('');
    },
    (error: unknown) => {
      console.error('Could not draw the picture:', error);
      say('The picture could not be drawn. Please try again, or report a bug if it keeps failing.');
    },
  );
}

/** What can be done with the picture in this browser. */
function fileActions(file: File, say: (message: string) => void): HTMLButtonElement[] {
  const actions = [
    button('Save', () => {
      downloadFile(file, file.name);
      say(`Saved as ${file.name}.`);
    }),
  ];
  if (typeof ClipboardItem !== 'undefined') {
    actions.push(
      button('Copy', () => {
        void navigator.clipboard.write([new ClipboardItem({ [file.type]: file })]).then(
          () => say('Picture copied.'),
          () => say('Your browser did not allow copying. Please save the picture instead.'),
        );
      }),
    );
  }
  if (navigator.canShare?.({ files: [file] })) {
    // Rejects when the reader closes the share sheet, which needs no message.
    actions.push(
      button('Share', () => void navigator.share({ files: [file] }).catch(() => undefined)),
    );
  }
  return actions;
}
