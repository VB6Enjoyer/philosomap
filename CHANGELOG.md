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

[Unreleased]: https://github.com/VB6Enjoyer/philosomap/commits/main
