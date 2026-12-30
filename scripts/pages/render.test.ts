import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileDetails, compileGraph } from '../../src/data/compile.ts';
import {
  makeConcept,
  makeDataset,
  makeRelation,
  makeSchool,
  makeThinker,
} from '../../src/data/testing/factories.ts';
import type { Dataset } from '../../src/data/schema.ts';
import {
  ICON_TAGS,
  mapPreviewTags,
  renderAboutPage,
  renderConceptPage,
  renderGreekTeachersPage,
  renderIndexPage,
  renderNotFoundPage,
  renderSchoolPage,
  siteHeader,
  sitePreviewImage,
  renderThinkerPage,
} from './render.ts';

function siteOf(dataset: Dataset) {
  return {
    graph: compileGraph(dataset),
    details: compileDetails(dataset),
    quotations: {},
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
      makeThinker('confucius', {
        name: 'Confucius',
        eras: ['classical-chinese'],
        image: {
          file: 'confucius.jpg',
          source: 'https://commons.wikimedia.org/wiki/File:Confucius.jpg',
          license: 'cc-by-sa-3.0-de',
          credit: 'A photographer',
        },
      }),
    ],
    schools: [makeSchool('academy', { name: 'Platonic Academy', summary: 'Founded by Plato.' })],
    concepts: [
      makeConcept('forms', [], {
        name: 'Theory of Forms',
        summary: 'Things we see copy unchanging Forms.',
        thinkers: [
          {
            thinker: 'plato',
            role: 'originated',
            confidence: 'documented',
            note: 'Set out the Forms in the Republic.',
            sources: ['Republic 514a'],
          },
        ],
      }),
    ],
  }),
);

describe('renderThinkerPage', () => {
  const page = renderThinkerPage(site, 'plato');

  it('credits a portrait with its licence, linked to the licence deed, and its source', () => {
    expect(renderThinkerPage(site, 'confucius')).toContain(
      '<figcaption>A photographer, <a href="https://creativecommons.org/licenses/by-sa/3.0/de/" ' +
        'rel="license">CC BY-SA 3.0 DE</a> ' +
        '(<a href="https://commons.wikimedia.org/wiki/File:Confucius.jpg">source</a>)</figcaption>',
    );
  });

  it('gives the country of a thinker whose birthplace is unknown', () => {
    const indian = siteOf(
      makeDataset({ thinkers: [makeThinker('nagarjuna', { country: 'India' })] }),
    );

    expect(renderThinkerPage(indian, 'nagarjuna')).toContain('<dt>Country</dt><dd>India</dd>');
  });

  it('titles the page with the thinker\u2019s name and dates', () => {
    expect(page).toContain('<title>Plato (c. 428 – c. 348 BCE) · Philosomap</title>');
  });

  it('loads a portrait only when shown, so that turning images off saves the download', () => {
    expect(renderThinkerPage(site, 'confucius')).toMatch(
      /<img src="\/images\/[^>]* loading="lazy">/,
    );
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

  it('says beside each source whether it was checked', () => {
    const checked = { text: 'Phaedo 59b', checked: { by: '<Ana>', on: '2027-01-15' } };
    const checkedPage = renderThinkerPage(
      siteOf(
        makeDataset({
          thinkers: [
            makeThinker('x', {
              relations: [
                makeRelation('influenced_by', 'y', { sources: ['Apology 34a', checked] }),
              ],
            }),
            makeThinker('y'),
          ],
        }),
      ),
      'x',
    );
    expect(checkedPage).toContain(
      '<cite>Apology 34a</cite> <span class="check check-unchecked">Not checked</span>',
    );
    expect(checkedPage).toContain(
      '<cite>Phaedo 59b</cite> <span class="check check-person">Checked by &lt;Ana&gt;, 2027-01-15</span>',
    );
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

  it('names a thinker\u2019s kind in words', () => {
    const popeSite = siteOf(
      makeDataset({
        eras: [{ id: 'classical-greek', name: 'Classical Greek' }],
        thinkers: [makeThinker('gregory', { name: 'Gregory', kind: 'religious-leader' })],
      }),
    );

    expect(renderThinkerPage(popeSite, 'gregory')).toContain('Religious leader');
  });

  it('names the Nobel Prize a thinker won', () => {
    const laureateSite = siteOf(
      makeDataset({
        thinkers: [
          makeThinker('russell', {
            nobel: { won: [{ prize: 'literature', year: 1950 }], nominated: [] },
          }),
        ],
      }),
    );

    expect(renderThinkerPage(laureateSite, 'russell')).toContain('Literature (1950)');
  });

  it('fails clearly for an unknown thinker', () => {
    expect(() => renderThinkerPage(site, 'nobody')).toThrow('nobody');
  });
});

describe('entry pages', () => {
  it('have a star the reader can press', () => {
    expect(renderSchoolPage(site, 'academy')).toMatch(
      /data-entry="school\/academy"[^>]*><button[^>]* data-favorite aria-pressed="false">/,
    );
  });

  it('keep the Listen button hidden until the browser proves able to read aloud', () => {
    expect(renderSchoolPage(site, 'academy')).toMatch(/<button[^>]* data-listen hidden>Listen</);
  });

  it('offer to add to the entry and to report a problem in it', () => {
    const page = renderThinkerPage(
      siteOf(makeDataset({ thinkers: [makeThinker('x', { name: 'A "B" C' })] })),
      'x',
    );
    expect(page).toContain('data-entry="thinker/x" data-entry-name="A &quot;B&quot; C"');
    expect(page).toMatch(/data-report="addition"[^>]*>Suggest an addition</);
    expect(page).toMatch(/data-report="problem"[^>]*>Report a problem</);
  });

  it('have a button that shows how to cite them', () => {
    expect(renderSchoolPage(site, 'academy')).toMatch(
      /data-entry="school\/academy"[^>]*>.*<button[^>]* data-cite [^>]*>Cite</,
    );
  });

  it('ask for better sources only where some connections rest on Wikipedia', () => {
    const pageCiting = (...sources: string[]) =>
      renderThinkerPage(
        siteOf(
          makeDataset({
            thinkers: [
              makeThinker('x', { relations: [makeRelation('influenced_by', 'y', { sources })] }),
              makeThinker('y'),
            ],
          }),
        ),
        'x',
      );
    expect(pageCiting('Wikipedia, X')).toContain('Suggest a better source');
    expect(pageCiting('X, Letters')).not.toContain('Suggest a better source');
    expect(pageCiting('X, Letters')).toContain('class="sourcing"');
  });
});

describe('every page', () => {
  const page = renderAboutPage(site, '<h1>About</h1>');

  it('applies the display options before its styles, so it is never drawn without them', () => {
    expect(page.indexOf('/display-options.js')).toBeGreaterThan(0);
    expect(page.indexOf('/display-options.js')).toBeLessThan(page.indexOf('rel="stylesheet"'));
  });

  it('has a hidden button for the display options, which their script shows', () => {
    expect(page).toMatch(/<button[^>]* data-display-options[^>]* hidden>/);
  });

  it('has a hidden button to report a bug, which its script shows', () => {
    expect(page).toContain('<script defer src="/page-tools.js">');
    expect(page).toMatch(/<button[^>]* data-report="bug"[^>]* data-needs-script hidden>/);
  });

  it('marks its own link in the navigation', () => {
    expect(page).toContain('<a href="/about/" aria-current="page">');
    expect(page.match(/aria-current/g)).toHaveLength(1);
  });

  it('lets keyboard users skip the navigation', () => {
    expect(page).toContain('href="#content"');
    expect(page).toContain('<main id="content"');
  });
});

describe('renderThinkerPage for screen readers', () => {
  const graph = makeDataset({
    thinkers: [
      makeThinker('plato', {
        native_name: 'Πλάτων',
        relations: [makeRelation('studied_under', 'socrates')],
      }),
      makeThinker('socrates'),
    ],
  });
  const page = renderThinkerPage(siteOf(graph), 'plato');

  it('gives the language of the native name', () => {
    expect(page).toContain('<p class="native-name" lang="el">Πλάτων</p>');
  });

  it('says what the word beside a relation means', () => {
    expect(page).toContain('certainty: </span>');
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

describe('renderConceptPage', () => {
  const page = renderConceptPage(site, 'forms');

  it('titles the page with the concept and gives its summary', () => {
    expect(page).toContain('<title>Theory of Forms · Philosomap</title>');
    expect(page).toContain('Things we see copy unchanging Forms.');
  });

  it('lists its thinkers by role, each linking to their page, with the note and sources', () => {
    expect(page).toContain('Originated by');
    expect(page).toContain('<a href="/thinkers/plato/">Plato</a>');
    expect(page).toContain('Set out the Forms in the Republic.');
    expect(page).toContain('Republic 514a');
  });

  it('links to the concept on the map and gives link previews its card', () => {
    expect(page).toContain('href="/#/concept/forms"');
    expect(page).toContain(
      '<meta property="og:image" content="https://example.org/previews/concepts/forms.png">',
    );
  });

  it('fails clearly for an unknown concept', () => {
    expect(() => renderConceptPage(site, 'nothing')).toThrow('nothing');
  });
});

describe('renderThinkerPage on concepts', () => {
  it('lists the concepts the thinker originated, linking to their pages', () => {
    const page = renderThinkerPage(site, 'plato');

    expect(page).toContain('<h3>Originated</h3>');
    expect(page).toContain('<a href="/concepts/forms/">Theory of Forms</a>');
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

  it('lists every concept', () => {
    expect(page).toContain('<a href="/concepts/forms/">Theory of Forms</a>');
  });

  it('links to every section from its index, in the order of the page', () => {
    const linked = [...page.matchAll(/<a href="#([^"]+)">/g)].map((match) => match[1]);
    const sections = [...page.matchAll(/<details class="index-section" id="([^"]+)">/g)].map(
      (match) => match[1],
    );

    expect(linked).toEqual(sections);
    expect(sections).toContain('schools');
    expect(sections).toContain('concepts');
  });

  it('folds each section under its name and how many it lists', () => {
    expect(page).toContain(
      '<summary><h2>Schools</h2> <span class="section-count">1</span></summary>',
    );
  });

  it('leaves out a section with nothing to list', () => {
    const withoutConcepts = renderIndexPage({ ...site, graph: { ...site.graph, concepts: [] } });

    expect(withoutConcepts).not.toContain('Concepts');
  });

  it('loads a script that exists', () => {
    const script = page.match(/<script type="module" src="([^"]+)">/)?.[1];

    expect(existsSync(resolve(import.meta.dirname, `../../public${script}`))).toBe(true);
  });
});

describe('renderGreekTeachersPage', () => {
  it('wraps the study in the site’s page, with its own address', () => {
    const page = renderGreekTeachersPage(site, '<h1>Who taught whom?</h1>');

    expect(page).toContain('<h1>Who taught whom?</h1>');
    expect(page).toContain('https://example.org/studies/greek-teachers/');
  });

  it('links only to thinkers the map has', () => {
    const root = resolve(import.meta.dirname, '../..');
    const study = readFileSync(resolve(root, 'pages/studies/greek-teachers.html'), 'utf8');
    const linked = [...study.matchAll(/href="\/thinkers\/([^/"]+)\/"/g)].map((match) => match[1]);

    expect(linked.length).toBeGreaterThan(0);
    expect(linked.filter((id) => !existsSync(resolve(root, `data/thinkers/${id}.yaml`)))).toEqual(
      [],
    );
  });
});

describe('renderNotFoundPage', () => {
  it('leads to the index and the map', () => {
    const page = renderNotFoundPage(site);

    expect(page).toContain('<h1>Page not found</h1>');
    expect(page).toContain('<a href="/thinkers/">all thinkers, schools and concepts</a>');
    expect(page).toContain('<a href="/">open the map</a>');
  });
});

describe('renderAboutPage', () => {
  it('wraps the About text in the site\u2019s page', () => {
    const page = renderAboutPage(site, '<h1>About</h1><p>Open data.</p>');

    expect(page).toContain('<title>About · Philosomap</title>');
    expect(page).toContain(
      `<meta property="og:image" content="https://example.org${sitePreviewImage(site.graph)}">`,
    );
    expect(page).toContain('<p>Open data.</p>');
  });
});

describe('sitePreviewImage', () => {
  it('changes when the map grows, so that a kept copy is not shown for the new image', () => {
    const [thinker] = site.graph.thinkers;
    const grown = { ...site.graph, thinkers: [...site.graph.thinkers, thinker!] };

    expect(sitePreviewImage(grown)).not.toBe(sitePreviewImage(site.graph));
  });
});

describe('ICON_TAGS', () => {
  it('names icons that exist', () => {
    const icons = [...ICON_TAGS.matchAll(/href="([^"]+)"/g)].map(([, href]) => href);

    expect(icons).toHaveLength(3);
    for (const icon of icons) {
      expect(existsSync(resolve(import.meta.dirname, `../../public${icon}`))).toBe(true);
    }
  });

  it('is on the generated pages', () => {
    expect(renderAboutPage(site, '<h1>About</h1>')).toContain(ICON_TAGS);
  });
});

describe('mapPreviewTags', () => {
  it('gives the map\u2019s own page the site card and its full address', () => {
    const tags = mapPreviewTags('https://example.org', site.graph);

    expect(tags).toContain(
      `<meta property="og:image" content="https://example.org${sitePreviewImage(site.graph)}">`,
    );
    expect(tags).toContain('<link rel="canonical" href="https://example.org/">');
    expect(tags).toContain('<meta property="og:title" content="Philosomap">');
  });
});

describe('siteHeader', () => {
  it('links to the games from every page, and says so on their own', () => {
    expect(siteHeader('/stats/')).toContain('<a href="/games/">Games</a>');
    expect(siteHeader('/games/')).toContain('<a href="/games/" aria-current="page">Games</a>');
  });
});

describe('quoted passages on the pages', () => {
  const TIE = 'plato:studied_under:socrates';
  const quotation = {
    place: '34a',
    text: 'Πλάτων <οὑτοσί>',
    language: 'grc',
    copyrighted: false,
    translation: 'Plato is here',
    translator: 'Benjamin Jowett',
    link: 'https://example.org/apology',
  };
  const quotedSite = { ...site, quotations: { [TIE]: { 'Apology 34a': [quotation] } } };

  it('opens the passage from its citation without a script', () => {
    const page = renderThinkerPage(quotedSite, 'plato');
    const id = `passage-${TIE}-0`;

    expect(page).toContain(`popovertarget="${id}"><cite>Apology 34a</cite>`);
    expect(page).toContain(`<div id="${id}" popover `);
  });

  it('shows the translation, the original with its language, and where to read on', () => {
    const page = renderThinkerPage(quotedSite, 'plato');

    expect(page).toContain('<blockquote>Plato is here</blockquote>');
    expect(page).toContain('<blockquote lang="grc" class="passage-original">');
    expect(page).toContain('34a · Translation: Benjamin Jowett · <a href="https://example.org/');
  });

  it('escapes what is quoted', () => {
    expect(renderThinkerPage(quotedSite, 'plato')).toContain('Πλάτων &lt;οὑτοσί&gt;');
  });

  it('leaves a citation without passages as plain text', () => {
    const page = renderThinkerPage(site, 'plato');

    expect(page).toContain('<cite>Apology 34a</cite>');
    expect(page).not.toContain('popovertarget');
  });
});
