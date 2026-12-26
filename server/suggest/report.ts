/**
 * Turns a reader's report (a bug, a problem in an entry, something to add) into
 * a GitHub issue. Issues are public and render Markdown, so what the reader
 * wrote goes in a code block: nothing in it can notify people, load an image or
 * pass for a link of ours.
 */
import { GitHubError, type GitHubClient, type IssueDraft } from './github.ts';
import { SuggestionError, nameIn } from './proposal.ts';
import type { Report } from './request.ts';

export const REPORT_LABEL = 'reader-report';
/** Past this many reports open, new ones are refused until some are handled. */
export const MAX_OPEN_REPORTS = 50;

/** GitHub does not wrap lines in a code block. */
const WRAP_COLUMNS = 90;
const TITLE_EXCERPT_CHARS = 60;

const KINDS: Record<Report['report'], { title: string; labels: string[] }> = {
  bug: { title: 'Bug', labels: ['bug'] },
  problem: { title: 'Problem', labels: ['data'] },
  addition: { title: 'Addition', labels: ['suggestion'] },
  check: { title: 'Citation check', labels: ['data', 'citation-check'] },
};

export interface ReportContext {
  github: GitHubClient;
  /** Origin of the site it was sent from, to link to the entry. */
  site: string;
}

/** @throws SuggestionError when the entry does not exist, too many wait, or GitHub refuses. */
export async function fileReport(report: Report, context: ReportContext): Promise<{ url: string }> {
  const { github } = context;
  try {
    if ((await github.openIssueCount(REPORT_LABEL)) >= MAX_OPEN_REPORTS) {
      throw new SuggestionError(
        503,
        'Many reports are waiting to be read. Try again in a few days.',
      );
    }
    return await github.openIssue(await draftIssue(report, context));
  } catch (error) {
    if (!(error instanceof GitHubError)) throw error;
    // Most likely a token without the "Issues" permission: see CONTRIBUTING.md.
    console.error(error);
    throw new SuggestionError(502, 'GitHub did not accept the report.');
  }
}

async function draftIssue(report: Report, { github, site }: ReportContext): Promise<IssueDraft> {
  const { title, labels } = KINDS[report.report];
  const entry = report.about && (await findEntry(github, report.about));
  return {
    title: `${title}${entry ? ` in ${entry.name}` : ''}: ${excerpt(report.message)}`,
    body: [
      'A reader sent this through the form on the site.',
      ...(entry
        ? [
            `**About:** [${entry.name.replace(/[[\]]/g, '')}](${site}${entry.page}) (\`${entry.file}\`)`,
          ]
        : []),
      codeBlock(report.message),
      ...(report.seen
        ? [`**Seen on:**\n${codeBlock(`${report.seen.page}\n${report.seen.browser}`)}`]
        : []),
      ...(report.credit ? [`**Sent by:** ${report.credit}`] : []),
    ].join('\n\n'),
    labels: [REPORT_LABEL, ...labels],
  };
}

async function findEntry(github: GitHubClient, { kind, id }: NonNullable<Report['about']>) {
  const file = `data/${kind}s/${id}.yaml`;
  const found = await github.readFile(file);
  if (!found) throw new SuggestionError(404, `There is no ${kind} "${id}" on the map.`);
  return { file, name: nameIn(found.text) ?? id, page: `/${kind}s/${id}/` };
}

/** The message's start on one line, for the title. */
function excerpt(message: string): string {
  const line = message.replace(/\s+/g, ' ');
  if (line.length <= TITLE_EXCERPT_CHARS) return line;
  const cut = line.slice(0, TITLE_EXCERPT_CHARS);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 1))}…`;
}

/** `text` in a fence longer than any run of backticks in it, so that it cannot close the block. */
function codeBlock(text: string): string {
  const longestRun = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(Math.max(3, longestRun + 1));
  return `${fence}text\n${text.split('\n').map(wrapLine).join('\n')}\n${fence}`;
}

function wrapLine(line: string): string {
  const lines = [''];
  for (const word of line.split(' ')) {
    const last = lines.at(-1) ?? '';
    if (last !== '' && last.length + 1 + word.length > WRAP_COLUMNS) lines.push(word);
    else lines[lines.length - 1] = last === '' ? word : `${last} ${word}`;
  }
  return lines.join('\n');
}
