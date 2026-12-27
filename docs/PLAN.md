# Philosomap: development plan

A zoomable, interactive map of human thought. Each node is a thinker shown with a portrait. Clicking a
node opens a drawer with their biography, ideas and works. Edges show how thinkers relate: who taught
whom, who influenced whom, who worked together and who fought whom.

The software is the easy part. The hard part is the dataset: it has to stay correct, sourced and
consistent as it grows from 30 nodes to thousands. Most of the decisions below exist to protect the
data.

---

## 1. Guiding principles

1. **Data first, in the repo.** Every thinker is a plain-text file under version control, so each
   change is reviewable in a PR and has a history. No database until there is a reason for one.
2. **Every edge carries a source and a confidence level.** "Antisthenes taught Diogenes" is an ancient
   tradition that modern scholars doubt. The map should show that, not flatten it into a fact.
3. **Grow by eras, not at random.** Each expansion wave covers one period and must link back into the
   existing graph before the next wave starts.
4. **Static first.** The app is a static site that loads a compiled `graph.json`. That is enough until
   at least several thousand nodes.
5. **Readable when big.** Plan for zoom levels, filters and focus modes from the start so the map does
   not become a hairball later.

---

## 2. Data model

### 2.1 Entities

| Entity       | What it is                                                                 | Example                                   |
| ------------ | -------------------------------------------------------------------------- | ----------------------------------------- |
| **Thinker**  | A person. Not only philosophers: `kind` covers scientists, economists etc. | Aristotle, Archimedes, Mises, Borges      |
| **School**   | A tradition, school or movement. Thinkers belong to zero or more.          | Eleatics, Stoicism, School of Salamanca   |
| **Relation** | A typed, directed (or symmetric) link between two thinkers or schools.     | Aristotle `studied_under` Plato           |
| **Era**      | A coarse period used for colour, filtering and expansion waves.            | Presocratic, Classical Greek, Hellenistic |

Schools are first-class so the map can say things that are not true of any single pair of people:
"Spooner and Tucker belong to individualist anarchism" is school membership, not an edge between them,
and "the Enlightenment was indirectly influenced by the School of Salamanca" is a school-to-school
relation.

### 2.2 Relation types

| Type            | Direction           | Meaning                                                    | Example                          |
| --------------- | ------------------- | ---------------------------------------------------------- | -------------------------------- |
| `studied_under` | student → teacher   | Personal instruction or membership of the teacher's circle | Plato → Socrates; Sowell → Hayek |
| `influenced_by` | later → earlier     | Read and absorbed the other's ideas                        | Nock → Ortega y Gasset           |
| `critiqued`     | critic → criticized | Argued against the other's ideas in writing or teaching    | Marx → Stirner                   |
| `collaborated`  | symmetric           | Worked together                                            | Marx ↔ Engels                    |
| `debated`       | symmetric           | A real two-way exchange or rivalry                         | Leibniz ↔ Clarke                 |

A pair can have more than one relation: Aristotle both `studied_under` and `critiqued` Plato.

### 2.3 Confidence levels

| Level         | Meaning                                                                 | Rendered as |
| ------------- | ----------------------------------------------------------------------- | ----------- |
| `documented`  | Attested by the thinkers themselves or reliable contemporary sources    | Solid line  |
| `traditional` | Reported by ancient or later tradition (e.g. Diogenes Laërtius), unsure | Dashed line |
| `scholarly`   | An inference widely accepted by modern scholarship                      | Dashed line |
| `contested`   | Proposed but actively disputed                                          | Dotted line |

### 2.4 File layout and format

YAML, one file per thinker and per school, because it is pleasant to write by hand and diffs well.

```
data/
  thinkers/
    aristotle.yaml
    plato.yaml
  schools/
    peripatetic.yaml
  eras.yaml
  images/
    aristotle.webp
```

Relations live in the file of the **later or acting** thinker (the student, the critic, the one
influenced). That is how biographies are written ("who shaped me, whom I argued against"), and it
gives every edge exactly one home. The validator rejects a symmetric relation recorded on both sides.

```yaml
id: aristotle
name: Aristotle
native_name: Ἀριστοτέλης
kind: philosopher # philosopher | scientist | mathematician | economist | writer | psychologist | ...
tier: 1 # 1 = canonical … 4 = minor; drives size and zoom-level visibility
born: { year: -384 } # negative = BCE, no year zero; add `circa: true` when uncertain
died: { year: -322 }
origin: { place: Stagira, modern_country: Greece } # or only `country: Greece` when the birthplace is unknown
eras: [classical-greek]
schools: [peripatetic]
fields: [metaphysics, logic, ethics, politics, biology]
wikidata: Q868
summary: >-
  Student of Plato for twenty years, then founder of the Lyceum. Systematized logic and wrote on
  nearly every field of inquiry of his time.
key_ideas:
  - title: Hylomorphism
    text: Things are compounds of matter and form; form is not a separate, eternal object.
works:
  - { title: Metaphysics }
  - { title: Nicomachean Ethics }
  - { title: Politics }
image:
  file: aristotle.webp
  source: https://commons.wikimedia.org/wiki/File:...
  license: public-domain
  credit: Roman copy after Lysippos
relations:
  - type: studied_under
    target: plato
    confidence: documented
    note: Member of the Academy for about twenty years.
    sources: ['Diogenes Laërtius, Lives V.1–2']
  - type: critiqued
    target: plato
    confidence: documented
    note: Rejects separately existing Forms.
    sources: ['Aristotle, Metaphysics A.9']
```

### 2.5 Build pipeline

`npm run build:data` does three things:

1. **Validate** every file against a schema (Zod): required fields, known enums, dates in range.
2. **Check integrity across files:** every `target` and `school` exists, no duplicate IDs, no person
   entered twice under two IDs, no duplicated symmetric edges, death after birth, and a warning when a student was born long before
   their teacher.
3. **Compile** everything into `public/graph.json`, what the map needs to draw, and
   `public/details.json`, the drawer's text and portrait credits, which the app loads once the map is up.

The same validation runs in CI, as `npm run check:data`, which fails on any error.

A build is more forgiving, so that one bad file never takes the site down. It sets aside the smallest
part at fault (a relation, a field, a portrait, or the whole file when nothing less will do), with
whatever pointed at it, and publishes the rest. The app lists what was set aside in the browser's
console. If more than 5% of the entries are lost, as with a broken `eras.yaml`, the build stops
instead, and the site published before stays up (`src/data/quarantine.ts`).

---

## 3. Tech stack (recommended)

| Concern         | Choice                                    | Why                                                                                |
| --------------- | ----------------------------------------- | ---------------------------------------------------------------------------------- |
| App             | Vite + TypeScript + React                 | Simple static build; React for the drawer, search and filters around the canvas    |
| Graph rendering | **Sigma.js** + `@sigma/node-image`        | WebGL, stays smooth at 10k+ nodes, supports portrait nodes                         |
| Graph model     | **graphology**                            | Sigma's data layer; has ForceAtlas2 layout, shortest paths and community detection |
| Schema          | Zod                                       | One schema used by the validator, the build script and the app's types             |
| Tests           | Vitest (data + logic), Playwright (smoke) | Validator and graph logic get unit tests; one end-to-end test opens a drawer       |
| Hosting         | Vercel                                    | Static site, free, deploys from `main`                                             |

I recommend Sigma over Cytoscape.js and React Flow because both of those slow down at a few thousand
image nodes, and the stated goal is to go down to minor thinkers. Cytoscape would be quicker for the
first 30 nodes, but switching renderers at 2,000 nodes would be a rewrite.

**Layout.** Two modes:

- **Constellation:** ForceAtlas2, run at build time and saved in `graph.json`, so the map does not
  rearrange itself on every load. When new nodes are added, the layout starts from the saved
  positions so existing thinkers barely move.
- **Timeline:** x = birth year (compressed for antiquity, where the graph is sparse), y = clustered by
  school. This is the mode that makes "a map of historical thought" literal.

**Visual encoding.** Node = round portrait; ring colour = primary school; size = tier. Edge colour =
relation type (teaching gold, influence blue-grey, critique red, collaboration green); line style =
confidence. Hovering a node dims everything that is not its neighbour.

---

## 4. Phases

Each phase ends with something usable and deployed.

### Phase 0: Foundations

- Scaffold Vite + React + TS in this repo; rename the package from the template name.
- Zod schema, `build:data` validator/compiler and its tests.
- CI runs tests and data validation on every PR.
- `CONTRIBUTING.md` with the data format and sourcing rules.

**Done when:** a two-thinker dataset (Socrates, Plato) validates, compiles and the test suite passes in
CI.

### Phase 1: Greek MVP

- Seed dataset of about 30 thinkers (section 5).
- Canvas with pan, zoom and portrait nodes; hover highlights neighbours.
- Drawer: portrait, dates, origin, schools, summary, key ideas, works, relations (each clickable),
  image credit.
- Legend for relation types and confidence levels.
- Deep links: `/#/thinker/plato` opens the map focused on Plato with the drawer open.
- Fallback avatar (initials on school colour) for anyone without a usable portrait.
- Deploy.

**Done when:** a visitor can open the site, click Thales and follow edges to Aristotle and Zeno of
Citium.

### Phase 2: Exploration tools

- Search by name (with alternate names and native spellings).
- Filters: era, school, field, relation type, minimum confidence, `kind`.
- **Focus mode:** show only a thinker and their neighbours up to N steps away.
- **Path finder:** "How is Thales connected to Huemer?" returns the shortest chain of relations.
- Timeline layout toggle.

### Phase 3: Authoring pipeline

This is what makes growing the dataset fast.

- **Wikidata importer** (`npm run import -- Q868`): reads the item from `Special:EntityData`, which
  is cached and not rate-limited like the API, and pulls name, dates, places, image, and the
  "influenced by" (P737), "student of" (P1066) and "student" (P802) claims into a **draft** YAML file
  marked `status: draft`. Drafts are hidden from the map until a human reviews them. Wikidata's
  influence claims are noisy, so they are suggestions only.
- **Image fetcher:** downloads a freely licensed portrait from Wikimedia Commons and records its credit and licence.
  It keeps the JPEG or PNG thumbnail Commons serves (about 330 pixels wide, 20–60 kB) rather than
  converting to WebP, which would need an image-processing dependency.
- Review checklist for data PRs: sources present, confidence justified, summary written in our own
  words (no pasted Wikipedia text: its license would bind the whole dataset).

### Phase 4: Expansion waves

One wave at a time, each in its own PRs. Each wave must connect to the existing graph through at least
a few edges, except where the history really is separate (early China and India start as their own
islands, and that is accurate).

| Wave | Period                       | Examples                                                                                    |
| ---- | ---------------------------- | ------------------------------------------------------------------------------------------- |
| W1   | Hellenistic & Roman          | Chrysippus, Carneades, Lucretius, Cicero, Seneca, Epictetus, Marcus Aurelius, Plotinus      |
| W2   | Classical China & India      | Confucius, Laozi, Mozi, Mencius, Zhuangzi, Xunzi, Han Feizi; the Buddha, Nāgārjuna          |
| W3   | Late antiquity & medieval    | Augustine, Boethius, al-Fārābī, Avicenna, Averroes, Maimonides, Aquinas, Ockham             |
| W4   | Renaissance & Salamanca      | Erasmus, Machiavelli, Vitoria, Soto, Molina, Mariana, Suárez                                |
| W5   | Early modern & Enlightenment | Grotius, Hobbes, Descartes, Spinoza, Locke, Leibniz, Hume, Smith, Rousseau, Kant            |
| W6   | 19th century                 | Hegel, Stirner, Marx, Engels, Mill, Proudhon, Bastiat, Spooner, Tucker, Nietzsche, Menger   |
| W7   | 20th–21st century            | Ortega y Gasset, Nock, Mises, Hayek, Wittgenstein, Popper, Rothbard, Sowell, Nozick, Huemer |
| W8   | Non-philosopher contributors | Freud, Borges, and others whose ideas fed into philosophy                                   |
| W9   | Asia after antiquity         | Xuanzang, Zhu Xi, Wang Yangming, Dōgen, Śaṅkara, Dharmakīrti, Nishida, Ambedkar             |

W3 matters structurally: the Islamic and Jewish commentators are the bridge that carries Greek
philosophy into the Latin West. Without them the graph has a misleading gap.

### Phase 5: Scale and polish

Done:

- **Level of detail:** at low zoom the network shows only tier 1–2 thinkers and reveals tiers 3 and
  4 as you zoom in; names that would overlap are left out. School clusters were left out: a school's
  members are scattered across the network, so a single label has no clear place.
- Mobile layout: the drawer becomes a bottom sheet (built in phase 3).
- Era colours chosen to stay distinct and readable under white initials, checked by a test.
- Faster first load: zod stays out of the browser bundle, `graph.json` downloads alongside the code,
  the drawer's text moved to `details.json`, loaded once the map is up, and portraits load as their
  thinkers come into view, behind a progress bar for the map's data.
- Text pages for every thinker and school, an index, a Stats page and an About page, readable without
  the map.
- Link-preview images for every page, drawn at build time.
- **Concept nodes:** ideas such as natural law or spontaneous order, drawn as squares among the
  thinkers who originated, developed or criticized them, behind a Concepts toggle; each link is
  sourced like a relation.
- **Suggestion form:** readers propose a relation or a missing thinker on the site; a Vercel function
  (`api/suggest.ts`) checks it against the schema and opens a pull request, a new thinker as a
  draft, with a honeypot, a per-visitor rate limit and a cap on open suggestions instead of a
  CAPTCHA.
- **Games** at `/games/` (`src/games/`), a second entry of the Vite build: connect two thinkers,
  guess a thinker from clues, put thinkers in order of birth, answer a quiz, name as many thinkers as
  you can in a minute, guess the connection between two, and pin birthplaces on a world map. Four difficulties limit the thinkers by tier. A challenge is a game, a difficulty and
  a seed, all in the address, so a link or a date gives everyone the same one. Scores stay in the
  browser.

Still to do:

- Performance budget: smooth panning at 3,000 nodes on a mid-range laptop.
- Optional bilingual content (English/Spanish).
- Optional desktop build (Tauri) for offline use.

### Later ideas (not planned yet)

- Fill in a suggested thinker's dates, names and portrait from the Wikidata ID the reader gives.

---

## 5. Phase 1 seed: Greek philosophy

Dates are approximate (BCE). Confidence levels follow section 2.3; these are a starting point and each
needs its source written into the data file.

### Thinkers (30)

| School / group     | Thinkers                                                                       |
| ------------------ | ------------------------------------------------------------------------------ |
| Milesians          | Thales (c. 624–546), Anaximander (c. 610–546), Anaximenes (c. 586–526)         |
| Pythagoreans       | Pythagoras (c. 570–495)                                                        |
| Ionian / unaligned | Xenophanes (c. 570–478), Heraclitus (c. 535–475)                               |
| Eleatics           | Parmenides (b. c. 515), Zeno of Elea (c. 490–430), Melissus (fl. c. 440)       |
| Pluralists         | Empedocles (c. 494–434), Anaxagoras (c. 500–428), Archelaus (fl. 5th c.)       |
| Atomists           | Leucippus (fl. 5th c.), Democritus (c. 460–370)                                |
| Sophists           | Protagoras (c. 490–420), Gorgias (c. 483–375)                                  |
| Socratics          | Socrates (c. 470–399), Xenophon (c. 430–354)                                   |
| Academy            | Plato (c. 428–348)                                                             |
| Cynics             | Antisthenes (c. 446–366), Diogenes of Sinope (c. 412–323), Crates (c. 365–285) |
| Cyrenaics          | Aristippus (c. 435–356)                                                        |
| Peripatetics       | Aristotle (384–322), Theophrastus (c. 371–287)                                 |
| Hellenistic        | Epicurus (341–270), Zeno of Citium (c. 334–262), Pyrrho (c. 360–270)           |
| Mathematicians     | Euclid (fl. c. 300), Archimedes (c. 287–212)                                   |

Archimedes and Euclid are deliberately included as `kind: mathematician`: they test the
"non-philosopher contributor" case early. Archimedes' links to the philosophical graph are thin
(mostly through Euclid's tradition), and the map should show that honestly rather than invent
connections.

### Relations

| From (acting)  | Type            | To          | Confidence  | Basis                                                   |
| -------------- | --------------- | ----------- | ----------- | ------------------------------------------------------- |
| Anaximander    | `studied_under` | Thales      | traditional | Doxographic tradition                                   |
| Anaximenes     | `studied_under` | Anaximander | traditional | Doxographic tradition                                   |
| Parmenides     | `influenced_by` | Xenophanes  | contested   | Aristotle reports he was "said to be" Xenophanes' pupil |
| Parmenides     | `critiqued`     | Heraclitus  | contested   | Debated whether fragment 6 targets Heraclitus           |
| Zeno of Elea   | `studied_under` | Parmenides  | documented  | Plato, _Parmenides_                                     |
| Melissus       | `influenced_by` | Parmenides  | scholarly   | Defends and extends Eleatic monism                      |
| Empedocles     | `influenced_by` | Parmenides  | scholarly   | Pluralism as a response to the Eleatic challenge        |
| Empedocles     | `influenced_by` | Pythagoras  | traditional | Later tradition makes him a Pythagorean                 |
| Anaxagoras     | `influenced_by` | Parmenides  | scholarly   | Pluralism as a response to the Eleatic challenge        |
| Leucippus      | `influenced_by` | Parmenides  | scholarly   | Aristotle presents atomism as an answer to the Eleatics |
| Democritus     | `studied_under` | Leucippus   | traditional | Aristotle and later sources pair them                   |
| Archelaus      | `studied_under` | Anaxagoras  | traditional | Diogenes Laërtius                                       |
| Socrates       | `studied_under` | Archelaus   | traditional | Diogenes Laërtius, Ion of Chios                         |
| Socrates       | `influenced_by` | Anaxagoras  | documented  | Plato, _Phaedo_ 97b–99d (read and was disappointed)     |
| Socrates       | `critiqued`     | Anaxagoras  | documented  | Same passage                                            |
| Plato          | `studied_under` | Socrates    | documented  | Plato's dialogues; Xenophon                             |
| Xenophon       | `studied_under` | Socrates    | documented  | Xenophon, _Memorabilia_                                 |
| Antisthenes    | `studied_under` | Socrates    | documented  | Xenophon, _Symposium_; Plato, _Phaedo_                  |
| Aristippus     | `studied_under` | Socrates    | documented  | Plato, _Phaedo_; Xenophon                               |
| Plato          | `influenced_by` | Heraclitus  | documented  | Aristotle, _Metaphysics_ A.6 (via Cratylus)             |
| Plato          | `influenced_by` | Pythagoras  | scholarly   | Aristotle, _Metaphysics_ A.6; ties to Archytas          |
| Plato          | `influenced_by` | Parmenides  | scholarly   | The dialogue _Parmenides_; Forms as unchanging being    |
| Plato          | `critiqued`     | Protagoras  | documented  | _Theaetetus_, _Protagoras_                              |
| Plato          | `critiqued`     | Gorgias     | documented  | _Gorgias_                                               |
| Diogenes       | `studied_under` | Antisthenes | contested   | Ancient tradition; modern scholars doubt the chronology |
| Diogenes       | `critiqued`     | Plato       | traditional | Anecdotes in Diogenes Laërtius VI                       |
| Crates         | `studied_under` | Diogenes    | traditional | Diogenes Laërtius VI                                    |
| Zeno of Citium | `studied_under` | Crates      | documented  | Diogenes Laërtius VII                                   |
| Zeno of Citium | `influenced_by` | Heraclitus  | scholarly   | Stoic physics: fire and logos                           |
| Aristotle      | `studied_under` | Plato       | documented  | Diogenes Laërtius V                                     |
| Aristotle      | `critiqued`     | Plato       | documented  | _Metaphysics_ A.9                                       |
| Aristotle      | `critiqued`     | Parmenides  | documented  | _Physics_ I                                             |
| Theophrastus   | `studied_under` | Aristotle   | documented  | Successor as head of the Lyceum                         |
| Epicurus       | `influenced_by` | Democritus  | documented  | Atomism; studied under the Democritean Nausiphanes      |
| Pyrrho         | `influenced_by` | Democritus  | traditional | Diogenes Laërtius IX, via Anaxarchus                    |
| Euclid         | `influenced_by` | Plato       | traditional | Proclus calls him a Platonist                           |
| Archimedes     | `influenced_by` | Euclid      | scholarly   | Works within the Euclidean tradition                    |

School-level relation: Stoicism `debated` Epicureanism (rival Athenian schools, documented).

---

## 6. Risks and hard problems

| Risk                                 | Mitigation                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------------ |
| Data curation is slow                | Wikidata importer for drafts; waves of ~30–80 thinkers; review checklist             |
| Edges become subjective or one-sided | Required `note` and `sources`; confidence levels; relation notes describe, not judge |
| Portrait licensing (living thinkers) | Public domain or CC0 first; CC BY/BY-SA credited with licence; else initials avatar  |
| Hairball at scale                    | Tiers + level of detail, filters, focus mode, timeline layout, precomputed layout    |
| Layout jumps when data grows         | Seed new layout runs from saved positions                                            |
| Uncertain ancient dates              | `circa`, `floruit` and ranges in the schema; display "c." and "fl."                  |
| Copying Wikipedia text               | Summaries written in our own words; Wikidata facts (CC0) are fine to import          |

---

## 7. Decisions

1. **Renderer:** Sigma.js.
2. **Language:** English only; translations may come later.
3. **License:** code is public domain under the Unlicense, data under CC0 1.0. Nothing may be taken from a
   source that claims copyright: summaries are written in our own words. Portraits are public
   domain or CC0 where possible; CC BY and CC BY-SA portraits are allowed, keep their own licence
   and are shown with their credit and licence.
4. **Hosting:** Vercel.
