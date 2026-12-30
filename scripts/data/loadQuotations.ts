/** Reads the quoted works under `quotations/works/`, one file each, reporting those that are faulty. */
import { quotedWorkSchema, type QuotedWork } from '../../src/quotations/schema.ts';
import { loadEntityDir, type LoadProblem } from './load.ts';

const WORKS_FOLDER = 'works';

export async function loadQuotedWorks(
  quotationsDir: string,
): Promise<{ works: QuotedWork[]; problems: LoadProblem[] }> {
  const problems: LoadProblem[] = [];
  const works = await loadEntityDir(quotationsDir, WORKS_FOLDER, quotedWorkSchema, problems);
  return { works, problems };
}
