# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Commit, PR-title and changelog enforcement (commitlint, Husky, GitHub Actions).
- PR template organized by Keep a Changelog categories.
- Code quality, comment, testing and security rules for Claude in `.claude/rules/`.
- Working-style rules in `CLAUDE.md` (read before editing, smallest change, verify before claiming done).
- `/changelog` and `/pr` slash commands in `.claude/commands/`.
- Prettier formatting, `.editorconfig`, a pre-commit hook (lint-staged) and a `Format` CI check.
- Data schema for thinkers, schools and eras in `src/data/schema.ts`: relation types, confidence levels, BCE dates and public-domain-only portraits.
- `npm run build:data` and `npm run check:data` (`scripts/build-data.ts`) validate `data/` and compile it into `public/graph.json`, reporting invalid files, broken references, duplicated relations and impossible dates.
- Seed dataset in `data/`: Socrates, Plato, the Socratic circle and the Academy.
- App shell (`src/App.tsx`, Vite + React) that loads the compiled graph.
- `CI` workflow (`.github/workflows/ci.yml`) that validates data, type-checks, tests and builds every PR.
- `README.md`, `CONTRIBUTING.md` (data format and sourcing rules) and the development plan in `docs/PLAN.md`.
- The project is released into the public domain under the Unlicense (`UNLICENSE`).
- Greek dataset in `data/`: 30 thinkers from Thales to Archimedes and 13 schools, with sourced relations.
- Interactive map (`src/map/MapCanvas.tsx`, Sigma.js): pan and zoom, initials portraits coloured by era, curved parallel edges, line style by certainty, and hovering or selecting a thinker highlights their connections.
- Map positions are computed at build time with ForceAtlas2 (`src/data/layout.ts`) and saved in `graph.json`, so the map looks the same on every load. Groups with no relations between them, such as the Greek, Chinese and Indian traditions, are laid out separately and placed side by side. Nodes are then pushed apart until none overlap at the size they are drawn.
- Details drawer (`src/details/`): origin, dates, era, schools, summary, key ideas, works and grouped relations with notes and sources; schools list their members. On narrow screens it becomes a bottom sheet.
- Deep links: `#/thinker/plato` and `#/school/stoic` open the drawer and centre the map on the thinker; browser back and forward work.
- Collapsible legend (`src/Legend.tsx`) for relation colours, certainty line styles and eras.
- `npm run report:missing` (`scripts/report-missing.ts`) lists thinkers still missing a Wikidata ID, portrait, native name, origin, dates or key ideas, so they can be filled in by hand.
- Search (`src/explore/SearchBox.tsx`): find thinkers and schools by name, alternate name or native spelling, ignoring case and accents (`διογενης` finds Diogenes); arrow keys and Enter pick a result.
- Filters (`src/explore/FilterPanel.tsx`): narrow the map by era, school, field, kind, relation type and certainty (any, not contested, documented only).
- Focus mode: show only the selected thinker and those within 1, 2 or 3 relations of them; selecting another thinker moves the focus.
- Path finder (`src/explore/PathPanel.tsx`): the shortest chain of relations between two thinkers, listed step by step ("Diogenes critiqued Plato, who influenced Euclid…") and lit up on the map. It respects the active filters, so with "Documented only" every step is a documented relation.
- Timeline layout (`src/map/timeline.ts`): toggle between the network and a timeline where x is the (estimated) birth year, compressed for antiquity, and each school gets its own lane, with century gridlines and lane labels. Lanes are grouped by era, so the Greek, Chinese and Indian schools form separate bands. The timeline opens zoomed in on the latest era, on the lanes that era began rather than older lanes it joined, at a scale where rows leave room for every name; nodes are drawn smaller there and keep their size when zooming, and every label is shown.
- Draft thinkers: a file with `status: draft` is validated but left off the map, and `npm run build:data` lists drafts awaiting review. A published thinker may not link to a draft or keep `TODO` placeholders (`src/data/integrity.ts`).
- `npm run import -- <Q-id>` (`scripts/import-wikidata.ts`) starts a draft thinker from their Wikidata item: names, dates, birthplace, kind, fields and era, with Wikidata's "student of" and "influenced by" claims as relations to review. It refuses thinkers already in the dataset.
- Hellenistic and Roman wave in `data/`: 31 thinkers from Plato's successors to Plotinus and Porphyry, including Chrysippus, Carneades, Cicero, Lucretius, Seneca, Epictetus, Marcus Aurelius and Sextus Empiricus, with 64 sourced relations (one of them added to Zeno of Citium) linking them to the Greek map. Adds the Roman Imperial era and the Middle Platonism and Neoplatonism schools.
- Classical China and India wave in `data/`: 17 Chinese thinkers from Confucius and Laozi to Han Feizi and Li Si, and 13 Indian thinkers from the Upanishadic sages and the Buddha to Nāgārjuna and Vasubandhu, with 41 sourced relations. They form two islands of their own, as the plan intends. Adds the Classical Chinese and Classical Indian eras and 13 schools (Confucianism, Daoism, Mohism, Legalism, the School of Names, Buddhism, Madhyamaka, Yogācāra, Jainism, Ājīvika, Lokāyata, Nyāya and Vaiśeṣika).
- Late antique and medieval wave in `data/`: 35 thinkers from Iamblichus, Augustine and Boethius through al-Fārābī, Avicenna, al-Ghazālī, Averroes and Maimonides to Aquinas, Duns Scotus, Ockham and Ibn Khaldūn, with 74 sourced relations. The Islamic and Jewish commentators link Greek philosophy to the Latin scholastics, so the whole wave joins the Western map. Adds the Late Antiquity and Medieval eras and four schools (Christian Platonism, Falsafa, Ashʿarism and Scholasticism).
- Renaissance and Salamanca wave in `data/`: 27 thinkers, from Petrarch, Ficino, Pico, Machiavelli, Erasmus, More, Luther, Montaigne, La Boétie, Bodin and Bruno to the School of Salamanca (Vitoria, Soto, Azpilcueta, Mercado, Molina, Báñez, Mariana and Suárez), with 59 sourced relations linking them to the ancient and medieval map. Adds the Renaissance era, shown in a new magenta in `src/map/theme.ts`, and three schools (Renaissance humanism, Florentine Platonism and the School of Salamanca).
- Early modern and Enlightenment wave in `data/`: 34 thinkers from Bacon, Galileo, Grotius, Hobbes and Descartes through Spinoza, Locke, Newton and Leibniz to Hume, Smith, Rousseau, Kant, Burke, Paine and Wollstonecraft, including the economists Cantillon, Quesnay and Turgot, with 84 sourced relations. Adds the Early Modern era, shown in a new sky blue in `src/map/theme.ts`, and six schools (Rationalism, Empiricism, Modern natural law, the Scottish Enlightenment, Physiocracy and the Encyclopédistes).
- 19th-century wave in `data/`: 40 thinkers, from Bentham, Fichte, Schelling, Hegel and Schopenhauer through Mill, Tocqueville, Kierkegaard, Marx and Engels to Nietzsche, Peirce and William James. It includes the classical economists (Malthus, Say, Ricardo), the French liberals (Constant, Dunoyer, Bastiat, Molinari), the anarchists (Godwin, Proudhon, Bakunin, Kropotkin, Warren, Spooner, Tucker), Spencer and Auberon Herbert, and the first Austrian economists (Menger, Böhm-Bawerk). They come with 105 sourced relations, one of them added to Kant. Schopenhauer's debt to the Buddha and Thoreau's to Confucius now link China and India to the rest of the map, so it forms a single network. Adds the 19th Century era, shown in a new emerald in `src/map/theme.ts`, and 12 schools (German Idealism, the Young Hegelians, Marxism, Utilitarianism, Classical Political Economy, the French Liberal School, Positivism, Anarchism, Individualist Anarchism, Transcendentalism, the Austrian School and Pragmatism).
- 20th- and 21st-century wave in `data/`: 46 thinkers with 140 sourced relations, one of them added to Kropotkin; Kierkegaard and Nietzsche join the new Existentialism school. Analytic philosophy: Frege, Russell, Moore, Wittgenstein, Carnap, Quine, Popper, Kuhn, Anscombe, Rawls and Nozick. Phenomenology and existentialism: Husserl, Heidegger, Sartre, Beauvoir and Camus, with Arendt and Foucault. Also Dewey, Unamuno, Ortega y Gasset, Weber, Isaiah Berlin and Oakeshott. Marxists: Lenin, Luxemburg, Gramsci and Lukács. Anarchists: Malatesta, Emma Goldman, Voltairine de Cleyre, Bookchin and Chomsky. Economists: Keynes, Mises, Hayek, Milton Friedman and Buchanan. Libertarians and market anarchists: Nock, Rand, Rothbard, Samuel Edward Konkin III, Hoppe, David Friedman, Sowell and Huemer. Adds the 20th–21st Century era, shown in a new lime in `src/map/theme.ts`, and four schools: Analytic Philosophy, Phenomenology, Existentialism and Anarcho-Capitalism. Anarchism, Individualist Anarchism, Marxism, Pragmatism and the Austrian School now extend into the new era.
- Review checklist for drafts and data PRs in `CONTRIBUTING.md` ("Reviewing a draft") and the PR template.
- `npm run fetch:image -- <thinker-id>` (`scripts/fetch-image.ts`) downloads a thinker's portrait from Wikimedia Commons (their Wikidata image, or `--file`) into `data/images/` and records its source and credit in their file. It refuses anything that is not public domain or CC0.
- Portraits on the map and in the drawer (`src/map/portrait.ts`, `src/details/PortraitCredit.tsx`) for thinkers whose file records an image, with the artist, license and a source link under the drawer; others keep their initials. `npm run build:data` copies the portraits into `public/images/`.

[Unreleased]: https://github.com/VB6Enjoyer/philosomap/commits/main
