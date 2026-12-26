/** The building blocks of the Stats page: figures under a label, and rankings with their top places. */
import type { Graph } from '../../src/data/schema.ts';
import { escapeMarkup } from '../markup.ts';
import { entityLink } from './render.ts';
import type { Nation, PairTally, Tally } from './stats.ts';

const TOP_COUNT = 10;
/** More joint winners than this are only counted, not all named. */
const MAX_WINNERS_NAMED = 3;

export interface Figure {
  label: string;
  value: string;
}

/** One place in a ranking. */
export interface Entry {
  /** Written only for the few entries shown: finding a page's name walks the whole graph. */
  markup: () => string;
  /** What it is ranked by; equal values share a place. */
  value: number;
  /** The value in words, such as `17 students`. */
  detail: string;
}

/** A question with its answer and the runners-up, best first. */
export interface Ranking {
  question: string;
  note?: string;
  entries: Entry[];
}

/** Ranks thinkers, schools or concepts, each linked to its page. */
export function entityRanking(
  graph: Graph,
  question: string,
  tallies: Tally[],
  noun: string,
  nouns = `${noun}s`,
): Ranking {
  return {
    question,
    entries: tallies.map(({ key, count }) => ({
      markup: () => entityLink(graph, key),
      value: count,
      detail: plural(count, noun, nouns),
    })),
  };
}

/** Ranks things without a page, such as names and cities. */
export function textRanking(
  question: string,
  tallies: Tally[],
  noun: string,
  nouns = `${noun}s`,
): Ranking {
  return {
    question,
    entries: tallies.map(({ key, count }) => ({
      markup: () => escapeMarkup(key),
      value: count,
      detail: plural(count, noun, nouns),
    })),
  };
}

/** Ranks pairs, such as `France on Germany`, each end written by `nameMarkup`. */
export function pairRanking(
  question: string,
  pairs: PairTally[],
  joiner: string,
  noun: string,
  nameMarkup: (key: string) => string,
  nouns = `${noun}s`,
): Ranking {
  return {
    question,
    entries: pairs.map(({ from, to, count }) => ({
      markup: () => `${nameMarkup(from)} ${joiner} ${nameMarkup(to)}`,
      value: count,
      detail: plural(count, noun, nouns),
    })),
  };
}

export function figureGrid(figures: Figure[]): string {
  return `<dl class="figures">${figures
    .map(({ label, value }) => `<div><dt>${escapeMarkup(label)}</dt><dd>${value}</dd></div>`)
    .join('')}</dl>`;
}

export function rankingList(rankings: Ranking[]): string {
  return rankings
    .filter(({ entries }) => entries.length > 0)
    .map(rankingBlock)
    .join('');
}

function rankingBlock({ question, note, entries }: Ranking): string {
  const best = entries[0]!;
  const answer = winnerMarkup(entries.filter(({ value }) => value === best.value));
  const top = entries.slice(0, TOP_COUNT);
  return `<div class="record"><h3>${escapeMarkup(question)}</h3><p class="record-answer">${answer} <span class="record-value">${best.detail}</span></p>${note ? `<p class="record-note">${escapeMarkup(note)}</p>` : ''}${
    top.length > 1
      ? `<details><summary>Top ${top.length}</summary><ol>${top
          .map(
            ({ markup, value, detail }) =>
              // Equal values share a place, as in 1, 2, 2, 4.
              `<li value="${top.findIndex((entry) => entry.value === value) + 1}">${markup()} <span class="record-value">${detail}</span></li>`,
          )
          .join('')}</ol></details>`
      : ''
  }</div>`;
}

/** Names those who tie for first place, or as many as there is room for. */
function winnerMarkup(winners: readonly Pick<Entry, 'markup'>[]): string {
  const named = winners.slice(0, MAX_WINNERS_NAMED).map(({ markup }) => markup());
  const others = winners.length - named.length;
  return [...named, ...(others > 0 ? [plural(others, 'other')] : [])].join(
    ' <span class="joint">and</span> ',
  );
}

/** Every nation with how many thinkers it has and its most connected; all but the first are folded. */
export function nationTable(graph: Graph, nations: Nation[]): string {
  const others = nations.slice(TOP_COUNT);
  return (
    nationRows(graph, nations.slice(0, TOP_COUNT)) +
    (others.length > 0
      ? `<details class="more-nations"><summary>The other ${formatCount(others.length)}</summary>${nationRows(graph, others)}</details>`
      : '')
  );
}

function nationRows(graph: Graph, nations: Nation[]): string {
  const rows = nations.map(({ name, thinkers, mostConnected, connections }) => {
    const winners = mostConnected.map((id) => ({ markup: () => entityLink(graph, id) }));
    const best =
      winners.length > 0
        ? `${winnerMarkup(winners)} <span class="record-value">${plural(connections, 'connection')}</span>`
        : 'No connections yet';
    return `<tr><th scope="row">${escapeMarkup(name)}</th><td>${formatCount(thinkers)}</td><td>${best}</td></tr>`;
  });
  return `<table class="nations"><thead><tr><th scope="col">Nation</th><th scope="col">Thinkers</th><th scope="col">Most connected</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

export function figure(label: string, value: number | string): Figure {
  return { label, value: typeof value === 'number' ? formatCount(value) : value };
}

export function shareFigure(label: string, count: number, total: number): Figure {
  const percent = ((count / Math.max(total, 1)) * 100).toFixed(1);
  return { label, value: `${formatCount(count)} <span class="share">${percent}%</span>` };
}

export function plural(count: number, noun: string, nouns = `${noun}s`): string {
  return `${formatCount(count)} ${count === 1 ? noun : nouns}`;
}

export function formatCount(count: number): string {
  return count.toLocaleString('en');
}
