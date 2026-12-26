import { describe, expect, it } from 'vitest';
import { compileDetails, compileGraph } from '../data/compile.ts';
import { makeConcept, makeDataset, makeRelation, makeThinker } from '../data/testing/factories.ts';
import { AI_CHECKER } from '../data/vocabulary.ts';
import { sourcingOf } from './sourcing.ts';

const relation = (target: string, ...sources: string[]) =>
  makeRelation('influenced_by', target, { sources });

const dataset = makeDataset({
  thinkers: [
    makeThinker('socrates'),
    makeThinker('plato', { relations: [relation('socrates', 'Plato, Apology 34a')] }),
    makeThinker('aristotle', {
      relations: [relation('plato', 'Wikipedia, Aristotle'), relation('socrates', 'Metaphysics')],
    }),
    makeThinker('theophrastus', { relations: [relation('aristotle', 'Wikipedia, Theophrastus')] }),
    makeThinker('hermit'),
  ],
  concepts: [makeConcept('forms', ['plato'])],
});
const graph = compileGraph(dataset);
const details = compileDetails(dataset);
const sourcing = (id: string) => sourcingOf(id, graph.edges, graph.conceptLinks, details);

describe('sourcingOf', () => {
  it('counts the connections made from either side, and those with concepts', () => {
    expect(sourcing('plato')).toEqual({
      share: 2 / 3,
      text: '2 of 3 connections here cite works other than Wikipedia.',
      checks: 'None of the 3 citations has been checked against the text.',
    });
  });

  it('says when every connection cites something else', () => {
    expect(sourcing('socrates')).toEqual({
      share: 1,
      text: 'Both connections here cite works other than Wikipedia.',
      checks: 'None of the 2 citations has been checked against the text.',
    });
  });

  it('says when Wikipedia is all there is', () => {
    expect(sourcing('theophrastus')).toEqual({
      share: 0,
      text: 'The one connection here rests on Wikipedia alone.',
      checks: 'Its citation has not been checked against the text.',
    });
  });

  it('counts the citations checked by a person and by AI', () => {
    const checked = (text: string, by: string) => ({ text, checked: { by, on: '2026-12-26' } });
    const checkedDataset = makeDataset({
      thinkers: [
        makeThinker('socrates'),
        makeThinker('plato', {
          relations: [
            makeRelation('influenced_by', 'socrates', {
              sources: [
                checked('Apology 34a', AI_CHECKER),
                checked('Phaedo 59b', 'Ana Ruiz'),
                'Republic 514a',
              ],
            }),
          ],
        }),
      ],
    });
    const { edges } = compileGraph(checkedDataset);

    expect(sourcingOf('plato', edges, [], compileDetails(checkedDataset))?.checks).toBe(
      'Citations checked against the text: 2 of 3, 1 by a person and 1 by AI.',
    );
  });

  it('covers concepts too', () => {
    expect(sourcing('forms')?.share).toBe(1);
  });

  it('leaves out connections whose text is missing', () => {
    const { 'aristotle:influenced_by:plato': _missing, ...edges } = details.edges;
    const incomplete = { ...details, edges };

    expect(sourcingOf('plato', graph.edges, graph.conceptLinks, incomplete)?.share).toBe(1);
  });

  it('has nothing to say of an entry without connections', () => {
    expect(sourcing('hermit')).toBeNull();
  });
});
