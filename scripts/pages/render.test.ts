import { describe, expect, it } from 'vitest';
import { compileDetails, compileGraph } from '../../src/data/compile.ts';
import {
  makeDataset,
  makeRelation,
  makeSchool,
  makeThinker,
} from '../../src/data/testing/factories.ts';
import type { Dataset } from '../../src/data/schema.ts';
import {
  mapPreviewTags,
  renderAboutPage,
  renderIndexPage,
  renderSchoolPage,
  renderThinkerPage,
} from './render.ts';

function siteOf(dataset: Dataset) {
  return {
    graph: compileGraph(dataset),
    details: compileDetails(dataset),
    origin: 'https://example.org',
  };
}

const site = siteOf(
  makeDataset({
    eras: [
      { id: 'classical-greek', name: 'Classical Greek' },
      { id: 'classical-chinese', name: 'Classical Chinese' },
    ],
    thinkers: [
      makeThinker('socrates', {
        name: 'Socrates',
        born: { year: -470, circa: true },
        died: { year: -399 },
        schools: ['academy'],
      }),
      makeThinker('plato', {
        name: 'Plato',
        born: { year: -428, circa: true },
        died: { year: -348, circa: true },
        summary: 'Wrote philosophy as dialogues.',
        schools: ['academy'],
        relations: [
          makeRelation('studied_under', 'socrates', {
            note: 'Followed him in Athens.',
            sources: ['Apology 34a'],
          }),
        ],
      }),
      makeThinker('confucius', { name: 'Confucius', eras: ['classical-chinese'] }),
    ],
    schools: [makeSchool('academy', { name: 'Platonic Academy', summary: 'Founded by Plato.' })],
  }),
);

describe('renderThinkerPage', () => {
  const page = renderThinkerPage(site, 'plato');

  it('titles the page with the thinker\u2019s name and dates', () => {
    expect(page).toContain('<title>Plato (c. 428 – c. 348 BCE) · Philosomap</title>');
  });

  it('describes the page with the summary, for search results and link previews', () => {
    expect(page).toContain('<meta name="description" content="Wrote philosophy as dialogues.">');
    expect(page).toContain(
      '<meta property="og:description" content="Wrote philosophy as dialogues.">',
    );
  });

  it('links each related thinker to their own page, with the note and its sources', () => {
    expect(page).toContain('<a href="/thinkers/socrates/">Socrates</a>');
    expect(page).toContain('Followed him in Athens.');
    expect(page).toContain('Apology 34a');
  });

  it('gives link previews the thinker\u2019s card image, at its full address', () => {
    expect(page).toContain(
      '<meta property="og:image" content="https://example.org/previews/thinkers/plato.png">',
    );
    expect(page).toContain('<meta name="twitter:card" content="summary_large_image">');
  });

  it('names its full address as the canonical one', () => {
    expect(page).toContain('<link rel="canonical" href="https://example.org/thinkers/plato/">');
  });

  it('links to the thinker on the map', () => {
    expect(page).toContain('href="/#/thinker/plato"');
  });

  it('links to the thinker\u2019s schools', () => {
    expect(page).toContain('<a href="/schools/academy/">Platonic Academy</a>');
  });

  it('escapes the data, so no text can add markup to the page', () => {
    const unsafe = siteOf(
      makeDataset({
        thinkers: [makeThinker('gorgias', { summary: '<script>alert(1)</script> & "' })],
      }),
    );

    const unsafePage = renderThinkerPage(unsafe, 'gorgias');

    expect(unsafePage).not.toContain('<script>');
    expect(unsafePage).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;');
  });

  it('fails clearly for an unknown thinker', () => {
    expect(() => renderThinkerPage(site, 'nobody')).toThrow('nobody');
  });
});

describe('renderSchoolPage', () => {
  it('lists the school\u2019s members, each linking to their page', () => {
    const page = renderSchoolPage(site, 'academy');

    expect(page).toContain('<title>Platonic Academy · Philosomap</title>');
    expect(page).toContain('<a href="/thinkers/socrates/">Socrates</a>');
    expect(page).toContain('<a href="/thinkers/plato/">Plato</a>');
  });
});

describe('renderIndexPage', () => {
  const page = renderIndexPage(site);

  it('lists every thinker under their era, in the order of the eras', () => {
    const greek = page.indexOf('Classical Greek');
    const chinese = page.indexOf('Classical Chinese');
    expect(greek).toBeGreaterThan(-1);
    expect(chinese).toBeGreaterThan(-1);
    expect(page.indexOf('/thinkers/socrates/')).toBeGreaterThan(greek);
    expect(page.indexOf('/thinkers/confucius/')).toBeGreaterThan(chinese);
  });

  it('lists the thinkers of an era from the earliest born', () => {
    expect(page.indexOf('/thinkers/socrates/')).toBeLessThan(page.indexOf('/thinkers/plato/'));
  });

  it('lists every school', () => {
    expect(page).toContain('<a href="/schools/academy/">Platonic Academy</a>');
  });
});

describe('renderAboutPage', () => {
  it('wraps the About text in the site\u2019s page', () => {
    const page = renderAboutPage(site, '<h1>About</h1><p>Open data.</p>');

    expect(page).toContain('<title>About · Philosomap</title>');
    expect(page).toContain(
      '<meta property="og:image" content="https://example.org/previews/site.png">',
    );
    expect(page).toContain('<p>Open data.</p>');
  });
});

describe('mapPreviewTags', () => {
  it('gives the map\u2019s own page the site card and its full address', () => {
    const tags = mapPreviewTags('https://example.org');

    expect(tags).toContain(
      '<meta property="og:image" content="https://example.org/previews/site.png">',
    );
    expect(tags).toContain('<link rel="canonical" href="https://example.org/">');
    expect(tags).toContain('<meta property="og:title" content="Philosomap">');
  });
});
