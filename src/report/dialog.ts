/** The dialog that sends a report. Plain DOM, since the text pages open it too. */
import { button, element } from '../dom.ts';
import { FORM_LIMITS } from '../suggest/form.ts';
import { sendSuggestion } from '../suggest/send.ts';
import {
  REPORT_TITLES,
  buildReport,
  newIssueUrl,
  type ReportKind,
  type ReportSubject,
} from './report.ts';

const DIALOG_CLASS = 'report-dialog';
const HEADING_ID = 'report-dialog-heading';
const MESSAGE_ROWS = 6;
/** Only a link to an issue on GitHub is shown to the reader. */
const ISSUE_URL = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+$/;

const QUESTIONS: Record<ReportKind, { label: string; hint: string }> = {
  bug: {
    label: 'What went wrong?',
    hint: 'What you did, what you expected and what happened instead.',
  },
  problem: {
    label: 'What is wrong?',
    hint: 'A mistake, a doubtful claim, a broken link… For a fact, please name a source.',
  },
  addition: {
    label: 'What should be added?',
    hint: 'A work, a key idea, a date, a connection… Please name your sources.',
  },
};

/** Messages not yet sent, by subject, so closing the dialog by mistake loses nothing. */
const unsent = new Map<string, string>();

/** Opens the form for a report on `subject`, over whichever page it is on. */
export function openReportDialog(subject: ReportSubject): void {
  if (document.querySelector(`.${DIALOG_CLASS}`)) return;
  const { kind, entry } = subject;
  const draftKey = `${kind} ${entry?.id ?? ''}`;

  const message = element('textarea', {
    id: 'report-message',
    rows: MESSAGE_ROWS,
    maxLength: FORM_LIMITS.message,
    required: true,
    value: unsent.get(draftKey) ?? '',
  });
  message.setAttribute('aria-describedby', 'report-message-hint');
  message.addEventListener('input', () => unsent.set(draftKey, message.value));
  const credit = element('input', {
    id: 'report-credit',
    maxLength: FORM_LIMITS.credit,
  });
  credit.setAttribute('autocomplete', 'nickname');
  const seen = { page: pageAddress(), browser: browserDescription() };
  const sendSeen = element('input', { type: 'checkbox', checked: true });
  const honeypot = element('input', { name: 'website', tabIndex: -1, autocomplete: 'off' });
  const status = element('p', { className: 'report-status', role: 'status' });
  const send = element('button', {
    type: 'submit',
    className: 'display-done',
    textContent: 'Send',
  });

  const form = element('form', { noValidate: true }, [
    element('div', { className: 'report-field' }, [
      element('label', { htmlFor: message.id, textContent: QUESTIONS[kind].label }),
      message,
      element('p', { id: 'report-message-hint', textContent: QUESTIONS[kind].hint }),
    ]),
    element('div', { className: 'report-field' }, [
      element('label', { htmlFor: credit.id, textContent: 'Your name (optional)' }),
      credit,
    ]),
    ...(kind === 'bug'
      ? [
          element('label', { className: 'report-seen' }, [
            sendSeen,
            element('span', {
              textContent: `Include this page’s address and my browser: ${seen.page}, ${seen.browser}`,
            }),
          ]),
        ]
      : []),
    trapField(honeypot),
    status,
    element('div', { className: 'display-actions' }, [
      button('Cancel', () => dialog.close()),
      send,
    ]),
  ]);

  const submit = async () => {
    const report = buildReport(subject, {
      message: message.value,
      credit: credit.value,
      seen: kind === 'bug' && sendSeen.checked ? seen : null,
    });
    if (!report) {
      status.replaceChildren('Write a sentence or two first.');
      message.focus();
      return;
    }
    send.disabled = true;
    status.replaceChildren('Sending…');
    const result = await sendSuggestion(report, honeypot.value);
    send.disabled = false;
    if (result.ok) {
      unsent.delete(draftKey);
      showThanks(form, result.url, () => dialog.close());
      return;
    }
    const onGitHub = externalLink('Send it on GitHub instead', newIssueUrl(subject, message.value));
    status.replaceChildren(`${result.error} `, onGitHub, ' (needs an account).');
  };
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!send.disabled) void submit();
  });

  const dialog = element('dialog', { className: `display-dialog ${DIALOG_CLASS}` }, [
    element('h2', {
      id: HEADING_ID,
      textContent: entry ? `${REPORT_TITLES[kind]}: ${entry.name}` : REPORT_TITLES[kind],
    }),
    element('p', {
      textContent:
        'This opens a public issue on GitHub, so leave out anything private. You need no account.',
    }),
    form,
  ]);
  dialog.setAttribute('aria-labelledby', HEADING_ID);
  // Escape closes the dialog alone, not the map's details as well.
  dialog.addEventListener('keydown', (event) => event.stopPropagation());
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  message.focus();
}

function showThanks(form: HTMLFormElement, url: string | null, onDone: () => void): void {
  const done = button('Done', onDone);
  done.className = 'display-done';
  const thanks = element('p', { className: 'report-status', role: 'status', tabIndex: -1 }, [
    new Text('Thank you. Your report was sent. '),
    ...(url && ISSUE_URL.test(url) ? [externalLink('Follow it on GitHub', url)] : []),
  ]);
  form.replaceWith(thanks, element('div', { className: 'display-actions' }, [done]));
  // The button that had the focus is gone.
  thanks.focus();
}

/** Hidden from people; bots that fill in every field fill this in too. */
function trapField(input: HTMLInputElement): HTMLElement {
  const trap = element('div', { className: 'report-trap' }, [
    element('label', {}, [new Text('Website'), input]),
  ]);
  trap.setAttribute('aria-hidden', 'true');
  return trap;
}

function externalLink(text: string, href: string): HTMLAnchorElement {
  return element('a', { href, textContent: text, target: '_blank', rel: 'noreferrer' });
}

/** Enough to find the page: the issue is on this site's own repository. */
function pageAddress(): string {
  const { pathname, search, hash } = window.location;
  return pathname + search + hash;
}

function browserDescription(): string {
  return `${navigator.userAgent}, ${window.innerWidth}×${window.innerHeight}`;
}
