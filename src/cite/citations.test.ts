import { describe, expect, it } from 'vitest';
import { citationText, citationsOf } from './citations.ts';

const PLATO = { id: 'plato', name: 'Plato', url: 'https://example.org/thinkers/plato/' };
const READ_ON = new Date(2026, 8, 5);

function cite(style: string, entry = PLATO): string {
  const citation = citationsOf(entry, READ_ON).find((candidate) => candidate.style === style);
  if (!citation) throw new Error(`no ${style} citation`);
  return citationText(citation);
}

describe('citationsOf', () => {
  it('cites an undated entry of an online reference work in APA style', () => {
    expect(cite('APA')).toBe(
      'Plato. (n.d.). In Philosomap. Retrieved September 5, 2026, from https://example.org/thinkers/plato/',
    );
  });

  it('shortens the month as MLA does', () => {
    expect(cite('MLA')).toBe(
      '“Plato.” Philosomap, https://example.org/thinkers/plato/. Accessed 5 Sept. 2026.',
    );
  });

  it('cites the entry by its headword in a Chicago note', () => {
    expect(cite('Chicago (note)')).toBe(
      'Philosomap, s.v. “Plato,” accessed September 5, 2026, https://example.org/thinkers/plato/.',
    );
  });

  it('writes a BibTeX record with the date in both forms', () => {
    expect(cite('BibTeX')).toBe(`@misc{philosomap-plato,
  title = {{Plato}},
  howpublished = {Philosomap},
  url = {https://example.org/thinkers/plato/},
  urldate = {2026-09-05},
  note = {Accessed 5 September 2026}
}`);
  });

  it('adds no second full stop to a name that ends with one', () => {
    expect(cite('APA', { ...PLATO, name: 'Martin Luther King Jr.' })).toMatch(
      /^Martin Luther King Jr\. \(n\.d\.\)/,
    );
  });

  it('escapes what TeX would take for a command', () => {
    expect(cite('BibTeX', { ...PLATO, name: 'Marx & {Engels}' })).toContain(
      'title = {{Marx \\& \\{Engels\\}}}',
    );
  });
});
