# Contributing data

The map is built from the YAML files in `data/`. Run `npm run check:data` after any change: it
validates every file and reports broken references.

## Files

| Path                      | Holds                                            |
| ------------------------- | ------------------------------------------------ |
| `data/eras.yaml`          | Periods, in chronological order                  |
| `data/thinkers/<id>.yaml` | One thinker; the file name is the thinker's `id` |
| `data/schools/<id>.yaml`  | One school, tradition or movement                |
| `data/images/<file>`      | Portraits referenced by a thinker's `image.file` |

IDs are lowercase slugs (`zeno-of-elea`) and are shared between thinkers and schools, because a
relation can point at either.

The full schema, with every allowed value, is in `src/data/schema.ts`. `data/thinkers/plato.yaml` is
a complete example.

## Dates

Years are integers; **negative means BCE** and there is no year zero, so 384 BCE is `-384`. Add
`circa: true` when the year is approximate. For thinkers whose birth and death are unknown, use
`floruit` (the peak of their activity) instead.

## Relations

Record each relation in the file of the **acting** thinker: the student, the one influenced, the
critic. Symmetric relations (`collaborated`, `debated`) go on one side only; the checker rejects
duplicates.

| Type            | Use it when                                              |
| --------------- | -------------------------------------------------------- |
| `studied_under` | Personally taught by, or a member of the target's circle |
| `influenced_by` | Read and absorbed the target's ideas                     |
| `critiqued`     | Argued against the target's ideas                        |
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

## Sourcing and copyright

Everything in this repository is public domain, so nothing may come from a source that claims
copyright over it:

- **Write summaries, key ideas and notes in your own words.** Do not paste text from Wikipedia,
  the Stanford Encyclopedia of Philosophy, books or other websites.
- **Facts are fine** (dates, places, who taught whom), and so is data from Wikidata, which is CC0.
- **Images must be `public-domain` or `cc0`**, with the original page in `image.source` and the
  artist or object in `image.credit`. Ancient busts and old paintings usually qualify; most photos of
  living or recently living people do not. Leave `image` out if there is no free portrait; the map will
  fall back to the thinker's initials.
- Cite sources as references (author, work, passage), not as quotations.

## Filling in gaps

Optional fields are often left out when a thinker is first added. `npm run report:missing` lists
every thinker still lacking a Wikidata ID, a portrait, a native name, an origin, dates or key ideas.
Pass a field to narrow it down, e.g. `npm run report:missing -- wikidata`. Works are not checked,
because many ancient thinkers wrote nothing.
