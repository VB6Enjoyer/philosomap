import { describe, expect, it } from 'vitest';
import { compileDetails, compileGraph } from '../../src/data/compile.ts';
import {
  makeConcept,
  makeDataset,
  makeSchool,
  makeThinker,
} from '../../src/data/testing/factories.ts';
import { CONCEPT_COLOR, ERA_COLORS } from '../../src/map/theme.ts';
import { cardSvg, conceptCard, schoolCard, siteCard, thinkerCard, wrapLines } from './card.ts';

const dataset = makeDataset({
  thinkers: [
    makeThinker('zeno', {
      name: 'Zeno of Citium',
      born: { year: -334, circa: true },
      died: { year: -262, circa: true },
      summary: 'Founded Stoicism in the Painted Porch.',
      schools: ['stoicism'],
    }),
  ],
  schools: [makeSchool('stoicism', { name: 'Stoicism', summary: 'Virtue is the only good.' })],
  concepts: [
    makeConcept('cosmopolitanism', ['zeno'], {
      name: 'Cosmopolitanism',
      summary: 'Every person is a citizen of the world.',
    }),
  ],
});
const site = { graph: compileGraph(dataset), details: compileDetails(dataset) };

describe('wrapLines', () => {
  it('breaks text at spaces into lines no longer than the limit', () => {
    expect(wrapLines('the unexamined life is not worth living', 16, 5)).toEqual([
      'the unexamined',
      'life is not',
      'worth living',
    ]);
  });

  it('ends the last line with an ellipsis when the text needs more lines', () => {
    expect(wrapLines('the unexamined life is not worth living', 16, 2)).toEqual([
      'the unexamined',
      'life is not…',
    ]);
  });

  it('cuts a word longer than a line', () => {
    expect(wrapLines('Weltanschauung', 8, 2)).toEqual(['Weltans…']);
  });
});

describe('thinkerCard', () => {
  it('shows the name, dates, era, schools, summary and initials in the era colour', () => {
    expect(thinkerCard(site, 'zeno')).toEqual({
      title: 'Zeno of Citium',
      subtitle: 'c. 334 – c. 262 BCE',
      meta: 'Classical Greek · Stoicism',
      text: 'Founded Stoicism in the Painted Porch.',
      badge: 'ZC',
      color: ERA_COLORS[0],
    });
  });
});

describe('schoolCard', () => {
  it('shows the school\u2019s name, eras and summary', () => {
    expect(schoolCard(site, 'stoicism')).toMatchObject({
      title: 'Stoicism',
      meta: 'School · Classical Greek',
      text: 'Virtue is the only good.',
    });
  });
});

describe('conceptCard', () => {
  it('shows the concept\u2019s name, its thinkers and summary in the concept colour', () => {
    expect(conceptCard(site, 'cosmopolitanism')).toEqual({
      title: 'Cosmopolitanism',
      meta: 'Concept · Zeno of Citium',
      text: 'Every person is a citizen of the world.',
      badge: 'C',
      color: CONCEPT_COLOR,
    });
  });
});

describe('conceptCard thinkers', () => {
  const linkTo = (thinker: string, role: 'originated' | 'adopted') => ({
    thinker,
    role,
    confidence: 'documented' as const,
    note: 'A note.',
    sources: ['A source'],
  });
  const withAdopter = makeDataset({
    thinkers: [makeThinker('seneca', { name: 'Seneca' }), makeThinker('zeno', { name: 'Zeno' })],
    concepts: [
      makeConcept('virtue', [], {
        thinkers: [linkTo('seneca', 'adopted'), linkTo('zeno', 'originated')],
      }),
    ],
  });

  it('names those who originated or developed a concept, not those who only adopted it', () => {
    const adopterSite = { graph: compileGraph(withAdopter), details: compileDetails(withAdopter) };
    expect(conceptCard(adopterSite, 'virtue').meta).toBe('Concept · Zeno');
  });
});

describe('siteCard', () => {
  it('counts the thinkers and relations on the map', () => {
    expect(siteCard(site).text).toContain('1 thinkers');
  });

  it('rounds large counts down, so a copy kept elsewhere stays true', () => {
    const thinkers = Array.from({ length: 1299 }, () => site.graph.thinkers[0]!);

    expect(siteCard({ ...site, graph: { ...site.graph, thinkers } }).text).toContain(
      '1,200+ thinkers',
    );
  });
});

describe('cardSvg', () => {
  it('draws a 1200 by 630 image, the size link previews expect', () => {
    const svg = cardSvg(thinkerCard(site, 'zeno'));

    expect(svg).toContain('width="1200" height="630"');
    expect(svg).toContain('Zeno of Citium');
  });

  it('shows a long name in full on up to three lines', () => {
    const svg = cardSvg({
      ...thinkerCard(site, 'zeno'),
      title: 'Anthony Ashley-Cooper, 3rd Earl of Shaftesbury',
    });

    expect(svg).toContain('Shaftesbury');
    expect(svg).not.toContain('…');
  });

  it('escapes the text, so no data can add markup to the image', () => {
    const svg = cardSvg({ ...thinkerCard(site, 'zeno'), text: '<script> & "quotes"' });

    expect(svg).not.toContain('<script>');
    expect(svg).toContain('&lt;script&gt; &amp; &quot;quotes&quot;');
  });
});
