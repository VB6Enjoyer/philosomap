# Philosomap

An interactive map of human thought. Each thinker is a node; edges show who taught, influenced,
critiqued, collaborated with or debated whom, each with its sources and a confidence level.

The goal is an open, sourced database of philosophical genealogy that students, teachers and
researchers can explore, query and correct, and in the long term a universal encyclopedia of
philosophy. Its scope, methodology and known limits are set out on
the [About page](https://philosomap-seven.vercel.app/about/) (source: `pages/about.html`).

Status: early development. See [the development plan](docs/PLAN.md).

## Development

Requires Node.js 22.18 or later (the data scripts run TypeScript directly).

```bash
npm install
```

```bash
npm run dev
```

| Command                       | What it does                                               |
| ----------------------------- | ---------------------------------------------------------- |
| `npm run dev`                 | Compile the data and start the dev server                  |
| `npm run build`               | Compile the data and build the site into `dist/`           |
| `npm run check:data`          | Validate `data/` without writing anything                  |
| `npm run report:missing`      | List thinkers missing optional metadata, such as portraits |
| `npm run import -- <Q-id>`    | Start a draft thinker from their Wikidata item             |
| `npm run fetch:image -- <id>` | Add a freely licensed portrait from Wikimedia Commons      |
| `npm test`                    | Run the test suite                                         |
| `npm run typecheck`           | Type-check the app and scripts                             |

## Adding thinkers

The dataset lives in `data/` as one YAML file per thinker, school and concept. See
[CONTRIBUTING.md](CONTRIBUTING.md) for the format and the sourcing rules.

Readers can also suggest a relation or a thinker through the form on the site, which opens a pull
request for review. It needs a GitHub token set in Vercel; see "Suggestions from readers" in
CONTRIBUTING.md and `.env.example`.

## Contact

VB6Enjoyer (Juani), seasons2cycles@gmail.com. Corrections can also go through the forms on the site or an
issue here.

## License

Both are in the public domain: the dataset in `data/` under [CC0 1.0](data/LICENSE), the code under
[the Unlicense](UNLICENSE). Contributions must be free of copyright claims too; see CONTRIBUTING.md.

The exception is portraits under CC BY or CC BY-SA in `data/images/`: they keep their own licence,
recorded with the artist and source in each thinker's file and shown with every portrait. Most
portraits are public domain or CC0.

The Ko-fi logo (`public/ko-fi-logo.png`) belongs to Ko-fi and is used only to link to a Ko-fi page.

Passages quoted from the sources are kept apart in `quotations/` and are not under CC0: some come from
works in copyright. [quotations/README.md](quotations/README.md) says which, and how to have one
removed.
