import { describe, expect, it } from 'vitest';
import { compileGraph } from '../data/compile.ts';
import { indexGraph } from '../data/graphIndex.ts';
import { makeConcept, makeDataset, makeSchool, makeThinker } from '../data/testing/factories.ts';
import { searchEntities } from './search.ts';
import { indexTexts } from './textIndex.ts';
import { normalizeForSearch } from './words.ts';

const index = indexGraph(
  compileGraph(
    makeDataset({
      thinkers: [
        makeThinker('diogenes-of-sinope', {
          name: 'Diogenes of Sinope',
          native_name: 'Διογένης ὁ Σινωπεύς',
          alt_names: ['Diogenes the Cynic'],
          tier: 2,
        }),
        makeThinker('zeno-of-citium', { name: 'Zeno of Citium', tier: 2 }),
        makeThinker('zeno-of-elea', { name: 'Zeno of Elea', tier: 3 }),
        makeThinker('plato', { name: 'Plato', tier: 1 }),
        makeThinker('beito', { name: 'David T. Beito', tier: 4 }),
      ],
      schools: [makeSchool('cynic', { name: 'Cynics' })],
      concepts: [
        makeConcept('cosmopolitanism', ['diogenes-of-sinope'], {
          name: 'Cosmopolitanism',
          alt_names: ['World citizenship'],
        }),
      ],
    }),
  ),
);

const ids = (query: string) => searchEntities(index, query).map((result) => result.id);

describe('normalizeForSearch', () => {
  it('drops accents, breathing marks and case', () => {
    expect(normalizeForSearch('Διογένης ὁ Σινωπεύς')).toBe('διογενησ ο σινωπευσ');
  });
});

describe('searchEntities', () => {
  it('returns nothing for a blank query', () => {
    expect(searchEntities(index, '   ')).toEqual([]);
  });

  it('finds a thinker by any word of their name, ignoring case', () => {
    expect(ids('SINOPE')).toEqual(['diogenes-of-sinope']);
  });

  it('finds a thinker by native name without accents', () => {
    expect(searchEntities(index, 'διογενης')).toEqual([
      {
        kind: 'thinker',
        id: 'diogenes-of-sinope',
        name: 'Diogenes of Sinope',
        matchedAlias: 'Διογένης ὁ Σινωπεύς',
      },
    ]);
  });

  it('reports the alternate name that matched', () => {
    expect(searchEntities(index, 'the cynic')[0]?.matchedAlias).toBe('Diogenes the Cynic');
  });

  it('finds schools', () => {
    expect(searchEntities(index, 'cyn')).toContainEqual({
      kind: 'school',
      id: 'cynic',
      name: 'Cynics',
    });
  });

  it('finds concepts, by name or alternate name', () => {
    expect(searchEntities(index, 'cosmo')).toContainEqual({
      kind: 'concept',
      id: 'cosmopolitanism',
      name: 'Cosmopolitanism',
    });
    expect(ids('citizenship')).toEqual(['cosmopolitanism']);
  });

  it('leaves out kinds that were not asked for', () => {
    expect(
      searchEntities(index, 'cyn', { kinds: ['thinker'] }).map((result) => result.kind),
    ).toEqual(['thinker']);
  });

  it('finds a name when the query skips a middle initial', () => {
    expect(ids('David Beito')).toEqual(['beito']);
  });

  it('finds a name from its words in another order, ignoring punctuation', () => {
    expect(ids('beito, david t')).toEqual(['beito']);
  });

  it('finds nothing when one of the query words matches no word of the name', () => {
    expect(ids('David Hume')).toEqual([]);
  });

  it('ranks more canonical thinkers first among equal matches', () => {
    expect(ids('zeno')).toEqual(['zeno-of-citium', 'zeno-of-elea']);
  });

  it('ranks names that start with the query above names that only contain it', () => {
    expect(ids('o')).toEqual([
      'diogenes-of-sinope',
      'zeno-of-citium',
      'zeno-of-elea',
      'plato',
      'beito',
      'cosmopolitanism',
    ]);
  });

  it('returns at most the requested number of results', () => {
    expect(searchEntities(index, 'zeno', { limit: 1 })).toHaveLength(1);
  });
});

describe('searchEntities with works and key ideas', () => {
  const texts = indexTexts({
    plato: {
      summary: '',
      works: [{ title: 'The Republic' }, { title: 'Phaedo' }],
      key_ideas: [
        { title: 'Theory of Forms', text: 'Beyond changing things are unchanging ones.' },
      ],
    },
    'zeno-of-citium': { summary: '', works: [{ title: 'Republic' }], key_ideas: [] },
    'zeno-of-elea': {
      summary: '',
      works: [{ title: 'Zeno on the Republics of Plato' }],
      key_ideas: [],
    },
  });
  const find = (query: string) => searchEntities(index, query, { texts });

  it('finds the thinkers who wrote a work, with or without its article', () => {
    const authors = ['plato', 'zeno-of-citium', 'zeno-of-elea'];
    expect(find('republic').map(({ id }) => id)).toEqual(authors);
    expect(find('the republic').map(({ id }) => id)).toEqual(authors);
    expect(find('republic')[0]?.found).toEqual({ in: 'work', title: 'The Republic' });
  });

  it('finds a thinker by a key idea’s title or by what is said about it', () => {
    const idea = { in: 'idea', title: 'Theory of Forms' };
    expect(find('theory forms')).toEqual([
      { kind: 'thinker', id: 'plato', name: 'Plato', found: idea },
    ]);
    expect(find('unchanging')[0]?.found).toEqual(idea);
  });

  it('lists a thinker once, by name when that matches better', () => {
    expect(find('plato')).toEqual([
      { kind: 'thinker', id: 'plato', name: 'Plato' },
      expect.objectContaining({ id: 'zeno-of-elea' }),
    ]);
  });

  it('leaves works out of queries too short to tell them apart', () => {
    expect(find('ph')).toEqual([]);
  });

  it('finds names alone until the works have loaded', () => {
    expect(ids('republic')).toEqual([]);
  });
});
