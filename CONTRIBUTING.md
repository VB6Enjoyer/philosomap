# Contributing data

The map is built from the YAML files in `data/`. Run `npm run check:data` after any change: it
validates every file and reports broken references.

## Files

| Path                      | Holds                                             |
| ------------------------- | ------------------------------------------------- |
| `data/eras.yaml`          | Periods, in chronological order                   |
| `data/thinkers/<id>.yaml` | One thinker; the file name is the thinker's `id`  |
| `data/schools/<id>.yaml`  | One school, tradition or movement                 |
| `data/images/<file>`      | Portraits referenced by a thinker's `image.file`  |
| `data/tours/<id>.yaml`    | One guided tour; the file name is the tour's `id` |
| `data/concepts/<id>.yaml` | One idea and the thinkers linked to it            |
| `data/geo/land.json`      | The coastlines drawn under the geography layout   |

IDs are lowercase slugs (`zeno-of-elea`) and are shared between thinkers, schools and concepts, so
a link names exactly one of them.

The full schema, with every allowed value, is in `src/data/schema.ts`. `data/thinkers/plato.yaml` is
a complete example.

## Who and what belongs

A **thinker** belongs when all three hold:

- They put forward, passed on, applied or opposed ideas, or became a subject of other thinkers'
  arguments. Fame alone is not enough, and lack of it is no bar.
- At least one tie to somebody already on the map can be sourced. If none can, add them to
  `docs/NEEDS-SOURCES.md` instead.
- They are not in the dataset already, under this or another name.

A **school** goes by a recognised name and has at least two members on the map. Members counted
themselves in it or are commonly counted in it; being influenced by a school is not membership.

A **source** is, in order of preference: the thinkers' own works; ancient and medieval biographers,
commentators and histories; modern scholarship and specialist encyclopedias; and only then a general
reference work such as Wikipedia. Replacing a relation's lone Wikipedia citation with the work it
rests on is one of the most useful corrections there is.

The public account of these criteria, and of where the data falls short of them, is the methodology
in `pages/about.html`. Change both together.

## Rank

`tier` sets a thinker's size on the map and how far out they can be seen. Judge it by their part in the
history of thought, not by their fame:

| Tier | For                                                                                                                 |
| ---- | ------------------------------------------------------------------------------------------------------------------- |
| 1    | Those whose own ideas shaped whole traditions, or whom many of the map's relations meet at. About a hundred in all. |
| 2    | Major figures of a school, field or period                                                                          |
| 3    | Everyone else with a distinct contribution; most rulers, artists and public figures                                 |
| 4    | Minor figures, students and commentators known mainly through someone else                                          |

Tier 1 is all that shows when the map opens, so raising someone to it means asking whether they should
be seen before everyone in tier 2. A ruler belongs there only as a thinker in their own right.

## Origin and country

`origin` is the birthplace: its `place`, the `modern_country` it lies in today and its `coordinates`.
When the birthplace isn't known, leave `origin` out and give the `country` alone, as it is called today:
the thinker's nationality or, before there were nations, where they lived and worked. Counts by nation use
either. Leave `country` out too when it isn't known or is disputed, and never use it beside a
`modern_country`.

## Tours

A guided tour walks from thinker to thinker, opening each in the drawer while the tour panel shows a
few sentences about them. A tour has a `title`, a one-line `summary` for the list of tours, and at
least two `steps`, each naming a `thinker` and the `text` to show:

```yaml
id: austrian-school
title: The Austrian school
summary: From Menger's theory of value in Vienna to Mises's seminar in New York.
steps:
  - thinker: carl-menger
    text: >-
      Carl Menger's Principles of Economics (1871) explained value by the importance people attach
      to goods for their own ends, not by the labour that went into them.
  - thinker: bohm-bawerk
    text: >-
      Böhm-Bawerk never studied under Menger in person but became his foremost follower through the
      Principles.
```

Every step must name a published thinker (not a draft). Keep the text to two or three sentences,
in your own words, and say nothing the thinkers' files and their sources do not support: a tour
narrates what the map records. Tours are listed by the birth year of their first thinker.

## Concepts

A concept is an idea, such as natural law or emptiness, drawn on the map as a square among the
thinkers linked to it. It has a `name`, optional `alt_names` and `fields`, a `summary` in your own
words, and at least one entry in `thinkers`. Each link has a `role`, a `confidence`, a `note` and
`sources`, judged like a relation's (see [Relations](#relations)):

| Role         | The thinker                                    |
| ------------ | ---------------------------------------------- |
| `originated` | First set out the idea, or is credited with it |
| `developed`  | Extended, systematized or applied it           |
| `adopted`    | Took it up as a premise of their own work      |
| `critiqued`  | Argued against it                              |

```yaml
id: theory-of-forms
name: Theory of Forms
alt_names: [Platonic Forms]
fields: [metaphysics, epistemology]
summary: >-
  The view that beyond the changing things we see stand unchanging Forms, which those things share
  in and which only thought can grasp.
thinkers:
  - thinker: plato
    role: originated
    confidence: documented
    note: Has Socrates explain beautiful things by their sharing in the Beautiful itself.
    sources:
      - Plato, Phaedo 100b–e
```

Links live in the concept's file, not the thinkers', and must name published thinkers, each once.
An idea someone held before it had a name can still be `originated` by them; say so in the note.
Where the credit is uncertain or the evidence is a later report, lower the confidence. Keep
`adopted` for thinkers whose own work rests on the idea, such as an economist who builds on
subjective value, rather than everyone who agreed with it.

## Dates

Years are integers; **negative means BCE** and there is no year zero, so 384 BCE is `-384`. Add
`circa: true` when the year is approximate. For thinkers whose birth and death are unknown, use
`floruit` (the peak of their activity) instead.

## Nobel Prizes

`nobel` records the prizes a thinker won and those they were nominated for but never won. It feeds
the Nobel Prize filter:

```yaml
nobel:
  won:
    - { prize: literature, year: 1950 }
  nominated: [peace]
```

The prizes are `physics`, `chemistry`, `medicine`, `literature`, `peace` and `economics`. Take
nominations only from the [Nobel archive](https://www.nobelprize.org/nomination/archive/), which
opens after 50 years; press reports of later ones are rumours. Do not list a prize under `nominated`
when the thinker won it.

## Relations

Record each relation in the file of the **acting** thinker: the student, the one influenced, the
critic. Symmetric relations (`collaborated`, `debated`) go on one side only; the checker rejects
duplicates.

| Type            | Use it when                                              |
| --------------- | -------------------------------------------------------- |
| `studied_under` | Personally taught by, or a member of the target's circle |
| `influenced_by` | Read and absorbed the target's ideas                     |
| `critiqued`     | Argued against the target's ideas or public conduct      |
| `collaborated`  | Worked together (symmetric)                              |
| `debated`       | Had a real two-way exchange or rivalry (symmetric)       |

Every relation needs a `confidence`, a `note` saying what the link was, and at least one entry in
`sources`:

| Confidence    | Meaning                                                              |
| ------------- | -------------------------------------------------------------------- |
| `documented`  | Attested by the thinkers themselves or reliable contemporary sources |
| `traditional` | Reported by ancient or later tradition, but uncertain                |
| `scholarly`   | An inference widely accepted by modern scholarship                   |
| `contested`   | Proposed but actively disputed                                       |

When in doubt, choose the weaker level and explain why in the note. Notes describe the relation;
they do not judge who was right.

### Checking a citation

A source is a plain reference until somebody compares it with the text; the site then shows it as
"Not checked". To check one, open the cited passage and see whether it supports the note, or the part
of the note it is cited for. If it does, record who checked it and when:

```yaml
sources:
  - 'Wikipedia, Plato'
  - text: 'Plato, Phaedo 59b'
    checked: { by: 'Ana Ruiz', on: 2027-01-15 }
```

- `by` is the name the site shows, so use the one you want to be credited with. `AI assistant` is kept
  for the assistant that drafts most entries; a check by a person replaces it.
- Finding both names on the page is not enough: the passage has to say what the note says.
- If the page is wrong, correct it before marking it. If the passage does not support the note, correct
  or remove the relation.
- If the reference, or what the note claims, changes later, remove `checked`.

Readers without a GitHub account can send a check with "Check a citation" under the summary of an
entry. It arrives as an issue labelled `citation-check`; open the text yourself, or judge whether the
report quotes enough of it, before adding the mark.

## Sourcing and copyright

The dataset is released under [CC0 1.0](data/LICENSE) and the code under the
[Unlicense](UNLICENSE), and so is whatever you contribute to them. Only some portraits keep a licence
of their own. Nothing may come from a source that claims copyright over it:

- **Write summaries, key ideas and notes in your own words.** Do not paste text from Wikipedia,
  the Stanford Encyclopedia of Philosophy, books or other websites.
- **Facts are fine** (dates, places, who taught whom), and so is data from Wikidata, which is CC0.
- **Images must be `public-domain`, `cc0`, or CC BY or CC BY-SA** (written as Commons codes them,
  with the version, e.g. `cc-by-4.0` or `cc-by-sa-3.0-de`), with the original page in
  `image.source` and the artist or object in `image.credit`. Prefer public-domain or CC0 images:
  ancient busts and old paintings usually qualify. Photos of modern thinkers are mostly CC BY or
  CC BY-SA; those portraits keep their own licence, are not covered by CC0, and are shown
  with their credit and licence wherever they appear. Never use a licence that forbids commercial
  use or changes (NC, ND). Leave `image` out if there is no usable portrait; the map will fall back
  to the thinker's initials.
- In `data/`, cite sources as references (author, work, passage), not as quotations. Passages go in
  `quotations/`, which is not under CC0.

## Quoting a passage

A connection can show the words it rests on. Each file in `quotations/works/` holds the passages of one
work; the site shows them when the citation is clicked. One passage may serve several connections:

```yaml
id: plato-phaedo # same as the file name
work: Plato, Phaedo # how the citations of the work begin
rights: public-domain # or copyrighted
language: grc # ISO 639 code of the passages
edition: John Burnet (1900–1907) # when `work` does not name the edition
translator: Benjamin Jowett # required with translations; ours are by "AI assistant"
passages:
  - relations: ['simmias:studied_under:socrates'] # source:type:target
    place: 59c # as in the citation, or within its range: 483b for "482c–527e"
    text: … # copied exactly, with […] where words are left out
    translation: … # into English
    translator: … # only when it is not the translator named above
    link: https://… # optional, where it can be read in context
```

`npm run check:data` refuses a passage whose connection does not exist or does not cite that place of
that work.

- **Quote only what shows the claim**, copied from the text itself and never from memory. Read what
  comes before and after: a passage must not say less, or something else, out of its context.
- **Public domain** here means published more than 95 years ago, with the author, editor and translator dead for
  more than 70 years. A modern translation of an ancient text is copyrighted: use an old one, or
  translate the original and name the translator. A website can show a later revision under the old
  name, so compare its wording with a scan of the printed book.
- **Copyrighted works** are held to 50 words a passage and 300 a work. The law gives no number; these
  are our own limits, and shorter is better.
- Texts under a licence that forbids commercial use or changes are left out.

`quotations/README.md` says what may be reused and how a passage is removed.

## Filling in gaps

Optional fields are often left out when a thinker is first added. `npm run report:missing` lists
every thinker still lacking a Wikidata ID, a portrait, a native name, an origin or its coordinates, a country,
dates or key ideas, and every thinker with no relation to or from anyone (`relations`).
Pass a field to narrow it down, e.g. `npm run report:missing -- wikidata`. Works are not checked,
because many ancient thinkers wrote nothing.

Thinkers held back or added thinly for want of sources, and claims still to check against the text
they cite, are listed by hand in `docs/NEEDS-SOURCES.md`.

## Importing from Wikidata

`npm run import -- Q1541` starts a new thinker from their Wikidata item (the Q-number in the item's
URL). It writes `data/thinkers/<id>.yaml` with `status: draft`, so the thinker stays off the map until
reviewed. Options:

- `--id <slug>`: the file name and ID; defaults to the English name (`cicero`).
- `--era <era-id>`: defaults to the era of the thinker born nearest in time, which is only a guess.
- `--tier <1-4>`: defaults to 3.
- `--force`: import even if a thinker with the same name exists. Without it, the importer refuses and
  suggests adding `wikidata:` to the existing file instead.

The draft holds facts from Wikidata (names, dates, birthplace, occupations, fields) and turns its
"student of" and "influenced by" claims into relations, but only to thinkers already in the dataset
_with a `wikidata` ID_. The other people Wikidata names are listed in comments at the top of the file.
Wikidata's influence claims are often loose, so every imported relation is a suggestion: its note and
sources are `TODO` placeholders, and the checker rejects a published file that still has any.

Wikimedia asks automated clients to identify themselves. Set `WIKIMEDIA_USER_AGENT` (for example
`philosomap-importer/0.1 (you@example.com)`) to add your contact; the default carries none.

## Adding a portrait

`npm run fetch:image -- plato` downloads the image on Plato's Wikidata item from Wikimedia Commons,
saves it as `data/images/plato.jpg` (250 pixels wide) with a 120-pixel copy in
`data/images/small/` for the map, and fills in `image` (source page, licence and credit) in his
file. Pass `--file "<Commons file name>"` to choose another file from Commons; any file already
recorded is replaced. The script refuses files that are not public domain, CC0, CC BY or CC BY-SA.
When Wikidata's image is CC BY or CC BY-SA, look in the thinker's Commons category for a
public-domain painting, engraving or photo first. Check that the picture shows the right person:
Wikidata's choice is sometimes a coin, a manuscript, a statue of someone else or a namesake.

## Locating a birthplace

The geography layout places each thinker at `origin.coordinates`, a latitude and longitude in
degrees; thinkers born in the same place gather around it. Thinkers without coordinates are left out
of that layout, and the map says how many.

```yaml
origin: { place: Athens, modern_country: Greece, coordinates: { lat: 37.98, lon: 23.73 } }
```

`npm run fetch:coordinates` fills them in from Wikidata for every thinker with an origin but no
coordinates; pass IDs (`npm run fetch:coordinates -- plato`) to do only those. It uses the birthplace
on the thinker's item whose name matches `origin.place`, or that lies within it, and reports the rest
rather than guess. When the item names no birthplace, or a different one from the file, find the
place's own item and pass it: `npm run fetch:coordinates -- pyrrho --place Q217667`. Check that it is
the ancient city and not a modern district of the same name. Coordinates may also be written by hand.

The coastlines and borders are Natural Earth's 1:110m land and boundary lines, which are public
domain. `npm run fetch:land` downloads them again into `data/geo/land.json` and
`data/geo/borders.json`. The borders are today's, and only PhilosoGuessr draws them.

## Reviewing a draft

Before removing `status: draft`, go through the file:

- [ ] **Summary and key ideas are in your own words**, two or three sentences, with no text copied
      from Wikipedia or any other source.
- [ ] **Every relation has a real source** (author, work, passage) and a note saying what the link was.
      Delete the relations you cannot source; a missing edge is better than a wrong one.
- [ ] Sources you compared with the text are marked with `checked` (see "Checking a citation").
- [ ] **Confidence is justified** by those sources (see the table above). Wikidata's claims default to
      `scholarly`; lower them to `traditional` or `contested` where that fits.
- [ ] **Relations are on the right side** (the student, the one influenced, the critic) and the type
      fits: being influenced is not the same as being taught.
- [ ] People listed in the header comments who are in the dataset under another name, or should be,
      are linked or noted for a later import.
- [ ] `era`, `tier`, `kind`, `fields` and `schools` fit the thinker; the era is a guess.
- [ ] `alt_names` are names people actually search for; drop odd transliterations. `native_name` is
      the name in the thinker's own language and script.
- [ ] Dates and `circa` match a reliable source.
- [ ] No `TODO` is left, the header comments are deleted, then `status: draft` is removed.
- [ ] `npm run check:data` passes.

## Suggestions from readers

Readers can suggest a relation or a missing thinker with the form on the site ("Suggest an
addition" under the title, or "Suggest a relation" in a thinker's drawer). `api/suggest.ts`, a
Vercel function, checks the suggestion against the schema and opens a pull request:

- A **relation** is added to the end of the thinker's `relations:` in their file.
- A **thinker** becomes a new `data/thinkers/<id>.yaml` with `status: draft`, so it stays off the map
  until reviewed. A Wikidata ID the reader gives is recorded, not fetched; `npm run import` can fill
  in the rest from it.

Each pull request is labelled `suggestion` and `skip-changelog`, and is titled and committed in the
Conventional Commits form the checks expect. Review it like any other data change, with the
checklist under "Reviewing a draft": edit the branch as needed, or close it. Remove
`skip-changelog` and add an entry if the change is worth one.

### Reports from readers

"Report a bug" in the menu, "Suggest an addition" and "Report a problem" under the name of every
thinker, school and concept, and "Check a citation" under its summary, take a message in the reader's own words. The same function opens an
issue for each, labelled `reader-report` and `bug`, `data`, `suggestion` or `citation-check`. The message sits in a
code block, so nothing in it can notify people or load an image. The limits are those of
suggestions, with at most 50 reports open. If the report cannot be sent, the reader gets a link to
GitHub's form for a new issue with the text filled in.

### Setting it up

The function needs a GitHub token to open pull requests and issues, which open under the token
owner's name.

1. On GitHub, create a fine-grained personal access token (Settings → Developer settings →
   Personal access tokens → Fine-grained tokens) limited to this repository, with **Contents**,
   **Issues** and **Pull requests** set to read and write, and an expiry date you will remember to
   renew. The permissions of a token already in use can be edited on GitHub; its value stays the same.
2. In Vercel (Project → Settings → Environment Variables), add it as `SUGGESTIONS_GITHUB_TOKEN` for
   Production, and for Preview to try the form on a preview deployment. Redeploy for it to take
   effect.

Without the token, the form answers that suggestions are not set up. The function refuses
suggestions for thinkers that are drafts or missing, relations already recorded, and thinkers
already in the dataset; it takes at most 5 suggestions an hour from one visitor and stops at 20 open
suggestion pull requests until some are handled. A field hidden from people catches bots that fill
in every field. Under `npm run dev` and `vite preview` there is no function, so the form says the
service is not available.
