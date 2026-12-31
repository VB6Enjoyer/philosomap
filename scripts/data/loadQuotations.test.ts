import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MAX_WORDS_PER_PASSAGE } from '../../src/quotations/schema.ts';
import { loadQuotedWorks } from './loadQuotations.ts';

function workWith(text: string): string {
  return `
id: yofre-fue-cuba
work: Juan B. Yofre, Fue Cuba (2014)
rights: copyrighted
language: es
passages:
  - relations: ['a:critiqued:b']
    place: '14'
    text: ${text}
`;
}

let quotationsDir: string;

beforeEach(async () => {
  quotationsDir = await mkdtemp(path.join(tmpdir(), 'philosomap-quotations-'));
  await mkdir(path.join(quotationsDir, 'works'));
});

afterEach(async () => {
  await rm(quotationsDir, { recursive: true, force: true });
});

describe('loadQuotedWorks', () => {
  it('reads one work from each file', async () => {
    await writeFile(path.join(quotationsDir, 'works/yofre-fue-cuba.yaml'), workWith('uno'));

    const { works, problems } = await loadQuotedWorks(quotationsDir);

    expect(problems).toEqual([]);
    expect(works.map(({ id }) => id)).toEqual(['yofre-fue-cuba']);
  });

  it('leaves out a copyrighted work quoted past the limit, and says so', async () => {
    const tooLong = 'uno '.repeat(MAX_WORDS_PER_PASSAGE + 1).trim();
    await writeFile(path.join(quotationsDir, 'works/yofre-fue-cuba.yaml'), workWith(tooLong));

    const { works, problems } = await loadQuotedWorks(quotationsDir);

    expect(works).toEqual([]);
    expect(problems.map(({ file }) => file)).toEqual(['works/yofre-fue-cuba.yaml']);
  });

  it('is empty when every quotation has been taken down', async () => {
    await rm(path.join(quotationsDir, 'works'), { recursive: true });

    expect(await loadQuotedWorks(quotationsDir)).toEqual({ works: [], problems: [] });
  });
});
