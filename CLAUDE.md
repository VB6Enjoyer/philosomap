## Overview

Philosomap: an interactive map of thinkers and how they relate (taught, influenced, critiqued,
collaborated, debated). Vite + React + TypeScript, Sigma.js for the map, Zod schemas. The dataset is
hand-written YAML under `data/`, compiled to `public/graph.json` (the map) and `public/details.json` (the drawer's text). Plan: `docs/PLAN.md`; data rules:
`CONTRIBUTING.md`.

## Commands

- Install: `npm install`
- Dev server: `npm run dev`
- Build: `npm run build` (compiles data, draws the link-preview images with `npm run build:previews`, then builds the app into `dist/`)
- Data: `npm run check:data` (validate only) or `npm run build:data` (write `public/graph.json`, `public/details.json`, `public/quotations.json` (from `quotations/`, kept out of the CC0 `data/`), `public/display-options.js` (from `src/display/`), `public/page-tools.js` (from `src/pageTools.ts`) and the static pages from `scripts/pages/`; the About text is `pages/about.html`)
- Missing metadata: `npm run report:missing [field]` lists thinkers lacking a Wikidata ID, portrait, etc.
- Authoring: `npm run import -- <Q-id>` writes a draft thinker from Wikidata; `npm run fetch:image -- <id>` adds a public-domain portrait from Commons; `npm run fetch:coordinates [-- <id>]` records birthplace coordinates from Wikidata
- Test: `npm test`
- Typecheck: `npm run typecheck`
- Lint commits: `npm run lint:commits`
- Format: `npm run format` (fix) or `npm run format:check` (verify); also run on commit and in CI
- Slash commands: `/changelog` drafts `[Unreleased]` entries, `/pr` writes the PR title and description

## Git commits and PRs

- Use Conventional Commits: `type(scope): short description`, imperative mood, lowercase, no trailing period.
- Types: feat, fix, docs, refactor, perf, test, build, ci, chore, revert. Use `feat!:` or a `BREAKING CHANGE:` footer for breaking changes.
- Never add Co-Authored-By, "Generated with Claude Code", session links, or any other AI attribution to commits or PR descriptions.
- PR titles follow the same Conventional Commits format.
- Keep PRs small and single-purpose; one logical change per commit. Don't touch unrelated files.
- Run tests and lint before pushing.

## Changelog (Keep a Changelog 1.1.0)

- Every user-visible change adds an entry to `CHANGELOG.md` under `## [Unreleased]`, in the same PR.
- Group entries under `### Added`, `### Changed`, `### Deprecated`, `### Removed`, `### Fixed`, `### Security`. Omit empty groups.
- Write entries for humans: short, present tense, saying what changed for the user and naming the file/module/endpoint affected so it's easy to locate. Not a copy of the commit message.
- Mark breaking changes in the entry (`**BREAKING:**`) and with `!` in the PR title.
- Pure internal changes (CI, formatting, refactors with no behavior change) may skip the entry; apply the `skip-changelog` label.
- Never edit released version sections. Releases move `[Unreleased]` entries under a new `## [x.y.z] - YYYY-MM-DD` heading and update the compare links at the bottom.

## PR descriptions

- Follow `.github/pull_request_template.md`: Summary, Changes (same Keep a Changelog categories, each entry naming where it happened), Testing, Breaking changes.
- Describe what changed and why, and how it was verified. No filler.

## Working style

- Read the relevant code before changing it; don't guess APIs, flags or file contents. Verify against the source or docs.
- Make the smallest change that solves the problem. No drive-by refactors, renames or reformatting in the same PR.
- If a request is ambiguous or has a risky trade-off, ask before building. Otherwise pick the sensible default and say so.
- Verify before claiming done: run the tests, linter and the code path you changed. Report failures honestly; never say it works without having run it.
- When finished, summarize what changed, what was verified, and anything left undone or uncertain.

## Code standards

Detailed rules live in `.claude/rules/` and load automatically:

- `code-quality.md`: readability, comments, design, error handling, formatting.
- `testing-and-security.md`: tests and security.

## Boundaries

- Never commit secrets or `.env` files.
- Ask before adding dependencies or changing CI workflows.
