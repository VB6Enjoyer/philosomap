import { describe, expect, it } from 'vitest';
import { compileDetails, compileGraph } from '../../src/data/compile.ts';
import type { Dataset } from '../../src/data/schema.ts';
import { makeDataset, makeRelation, makeThinker } from '../../src/data/testing/factories.ts';
import { renderStatsPage } from './renderStats.ts';

const pageOf = (dataset: Dataset) =>
  renderStatsPage({
    graph: compileGraph(dataset),
    details: compileDetails(dataset),
    quotations: {},
    origin: 'https://example.org',
  });

const page = pageOf(
  makeDataset({
    thinkers: [
      makeThinker('socrates', { name: 'Socrates' }),
      makeThinker('plato', {
        name: 'Plato',
        relations: [
          makeRelation('studied_under', 'socrates'),
          makeRelation('critiqued', 'socrates'),
        ],
      }),
      makeThinker('xenophon', {
        name: 'Xenophon <the Athenian>',
        relations: [makeRelation('studied_under', 'socrates')],
      }),
    ],
  }),
);

/** The block that answers one question. */
function record(html: string, question: string): string {
  const block = html
    .split('<div class="record">')
    .find((part) => part.includes(`<h3>${question}<`));
  if (!block) throw new Error(`No record "${question}"`);
  return block;
}

describe('renderStatsPage', () => {
  it('counts what the map holds', () => {
    expect(page).toContain('<dt>Thinkers</dt><dd>3</dd>');
    expect(page).toContain('<dt>Connections</dt><dd>3</dd>');
  });

  it('gives each type of connection its number and share', () => {
    expect(page).toContain('<dt>Teaching</dt><dd>2 <span class="share">66.7%</span></dd>');
  });

  it('answers a question with a link to the winner and the number', () => {
    expect(record(page, 'Taught the most people')).toContain(
      '<p class="record-answer"><a href="/thinkers/socrates/">Socrates</a> <span class="record-value">2 students</span></p>',
    );
  });

  it('names those who tie, and gives them the same place in the ranking', () => {
    const teachers = record(page, 'Most teachers');

    expect(teachers).toMatch(/Plato<\/a> <span class="joint">and<\/span> <a/);
    expect(teachers.match(/<li value="1">/g)).toHaveLength(2);
  });

  it('counts joint winners beyond the third instead of naming them all', () => {
    const students = ['a', 'b', 'c', 'd', 'e'].map((id) =>
      makeThinker(id, { relations: [makeRelation('studied_under', 'socrates')] }),
    );
    const crowded = pageOf(makeDataset({ thinkers: [makeThinker('socrates'), ...students] }));

    expect(record(crowded, 'Most teachers')).toContain('2 others');
  });

  it('says how much rests on Wikipedia alone', () => {
    const onWikipedia = pageOf(
      makeDataset({
        thinkers: [
          makeThinker('socrates'),
          makeThinker('plato', {
            relations: [
              makeRelation('studied_under', 'socrates', { sources: ['Wikipedia, Plato'] }),
              makeRelation('critiqued', 'socrates', { sources: ['Wikipedia, Plato', 'Phaedo'] }),
            ],
          }),
        ],
      }),
    );

    expect(onWikipedia).toContain(
      '<dt>Connections resting on Wikipedia alone</dt><dd>1 <span class="share">50.0%</span></dd>',
    );
  });

  it('says how many citations were checked by AI', () => {
    const checked = { text: 'Phaedo', checked: { by: 'AI assistant', on: '2026-12-26' } };
    const page = pageOf(
      makeDataset({
        thinkers: [
          makeThinker('socrates'),
          makeThinker('plato', {
            relations: [makeRelation('critiqued', 'socrates', { sources: ['Apology', checked] })],
          }),
        ],
      }),
    );

    expect(page).toContain(
      '<dt>Citations checked against the text by AI</dt><dd>1 <span class="share">50.0%</span></dd>',
    );
  });

  it('lists every nation with its number of thinkers and the most connected one', () => {
    const table = pageOf(
      makeDataset({
        thinkers: [
          makeThinker('nagarjuna', { name: 'Nagarjuna', country: 'India' }),
          makeThinker('aryadeva', {
            country: 'Sri Lanka',
            relations: [makeRelation('studied_under', 'nagarjuna')],
          }),
        ],
      }),
    );

    expect(table).toContain(
      '<tr><th scope="row">India</th><td>1</td><td><a href="/thinkers/nagarjuna/">Nagarjuna</a> <span class="record-value">1 connection</span></td></tr>',
    );
  });

  it('folds the nations after the tenth', () => {
    const thinkers = Array.from({ length: 12 }, (_, index) =>
      makeThinker(`person-${index}`, { country: `Country ${index}` }),
    );

    expect(pageOf(makeDataset({ thinkers }))).toContain('<summary>The other 2</summary>');
  });

  it('escapes names', () => {
    expect(page).toContain('Xenophon &lt;the Athenian&gt;');
    expect(page).not.toContain('<the Athenian>');
  });

  it('leaves out questions nothing in the data answers', () => {
    expect(page).not.toContain('Most debates');
  });

  it('can be written for an empty map', () => {
    expect(pageOf(makeDataset())).toContain('<dt>Thinkers</dt><dd>0</dd>');
  });
});
