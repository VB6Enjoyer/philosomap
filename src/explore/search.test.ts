import { describe, expect, it } from 'vitest';
import { compileGraph } from '../data/compile.ts';
import { indexGraph } from '../data/graphIndex.ts';
import { makeConcept, makeDataset, makeSchool, makeThinker } from '../data/testing/factories.ts';
import { normalizeForSearch, searchEntities } from './search.ts';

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
