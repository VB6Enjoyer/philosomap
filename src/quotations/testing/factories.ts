import { quotedWorkSchema, type Passage, type QuotedWork } from '../schema.ts';

/** A valid quoted work, so each test states only the fields it cares about. */
export function makeQuotedWork(
  passages: Passage[],
  overrides: Partial<QuotedWork> = {},
): QuotedWork {
  return quotedWorkSchema.parse({
    id: 'plato-apology',
    work: 'Plato, Apology',
    rights: 'public-domain',
    language: 'grc',
    passages,
    ...overrides,
  });
}
