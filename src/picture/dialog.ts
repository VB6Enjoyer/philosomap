/** Shows a picture drawn for the reader, to look at before they save, copy or share it. */
import { downloadFile } from '../download.ts';
import { button, element, openDialog } from '../dom.ts';
import { afterPaint } from '../loading/afterPaint.ts';

export interface Picture {
  /** Without its extension. */
  fileName: string;
  /** Stands for the picture where it is not seen. */
  description: string;
  draw: () => Promise<Blob>;
}

export interface PictureChoice extends Picture {
  label: string;
}

/** Opens at once, and shows the picture when it is drawn. */
export function openPictureDialog(heading: string, picture: Picture): void {
  openWith(heading, ({ show }) => {
    show(picture);
    return [];
  });
}

/** Like `openPictureDialog`, with several pictures to choose from; the first is shown until another is. */
export function openPictureChoiceDialog(
  heading: string,
  choices: readonly [PictureChoice, ...PictureChoice[]],
): void {
  openWith(heading, ({ show }) => {
    const buttons = choices.map((choice) => {
      const chosen = button(choice.label, () => choose(choice, chosen));
      return chosen;
    });
    const choose = (choice: PictureChoice, chosen: HTMLButtonElement | undefined) => {
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === chosen));
      show(choice);
    };
    choose(choices[0], buttons[0]);
    return [element('div', { className: 'picture-choices' }, buttons)];
  });
}

/** @param choose Makes what stands over the picture, and shows the first one. */
function openWith(
  heading: string,
  choose: (dialog: { show: (picture: Picture) => void }) => Node[],
): void {
  const status = element('p', { className: 'display-status', role: 'status' });
  const preview = element('div', { className: 'picture-preview' });
  const fileButtons = element('div', { className: 'picture-actions' });
  const done = button('Done', () => dialog.close());
  done.className = 'display-done';
  const say = (message: string) => status.replaceChildren(message);

  let shown: Picture | null = null;
  let release = () => {};
  const show = (picture: Picture) => {
    shown = picture;
    release();
    preview.replaceChildren();
    fileButtons.replaceChildren();
    say('Drawing the picture…');
    // Once the message is on screen, since drawing a large picture holds the page up.
    void afterPaint()
      .then(picture.draw)
      .then(
        (image) => {
          // Closed, or another chosen, in the meantime.
          if (shown !== picture) return;
          const url = URL.createObjectURL(image);
          release = () => URL.revokeObjectURL(url);
          preview.replaceChildren(element('img', { src: url, alt: picture.description }));
          const extension = image.type === 'image/jpeg' ? 'jpg' : 'png';
          const file = new File([image], `${picture.fileName}.${extension}`, { type: image.type });
          fileButtons.replaceChildren(...fileActions(file, say));
          say('');
        },
        (error: unknown) => {
          console.error('Could not draw the picture:', error);
          if (shown !== picture) return;
          say(
            'The picture could not be drawn. Please try again, or report a bug if it keeps failing.',
          );
        },
      );
  };
  const choices = choose({ show });
  const dialog = openDialog('picture-dialog', heading, [
    ...choices,
    preview,
    status,
    element('div', { className: 'display-actions' }, [fileButtons, done]),
  ]);
  dialog.addEventListener('close', () => {
    shown = null;
    release();
  });
}

/** What can be done with the picture in this browser. */
function fileActions(file: File, say: (message: string) => void): HTMLButtonElement[] {
  const actions = [
    button('Save', () => {
      downloadFile(file, file.name);
      say(`Saved as ${file.name}.`);
    }),
  ];
  // The clipboard takes no other kind of image.
  if (file.type === 'image/png' && typeof ClipboardItem !== 'undefined') {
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
