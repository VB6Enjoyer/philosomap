/**
 * A source as the data files cite it, and whether anyone has compared it with
 * the text. Shared by the build, the drawer, the pages and the Stats page.
 */
import type { Check, Citation } from './schema.ts';
import { AI_CHECKER } from './vocabulary.ts';

export type CheckStatus = 'unchecked' | 'ai' | 'person';

export interface CheckMark {
  status: CheckStatus;
  label: string;
}

export function citationText(citation: Citation): string {
  return typeof citation === 'string' ? citation : citation.text;
}

export function checkStatus(citation: Citation): CheckStatus {
  const check = checkOf(citation);
  if (!check) return 'unchecked';
  return check.by === AI_CHECKER ? 'ai' : 'person';
}

/** What is said beside a citation: who compared it with the text, and when. */
export function checkMark(citation: Citation): CheckMark {
  const check = checkOf(citation);
  const status = checkStatus(citation);
  if (!check) return { status, label: 'Not checked' };
  const checker = status === 'ai' ? 'AI' : check.by;
  return { status, label: `Checked by ${checker}, ${check.on}` };
}

/** How many citations have each status. */
export function countChecks(citations: readonly Citation[]): Record<CheckStatus, number> {
  const counts: Record<CheckStatus, number> = { unchecked: 0, ai: 0, person: 0 };
  for (const citation of citations) counts[checkStatus(citation)] += 1;
  return counts;
}

function checkOf(citation: Citation): Check | undefined {
  return typeof citation === 'string' ? undefined : citation.checked;
}
