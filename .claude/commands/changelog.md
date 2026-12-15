---
description: Draft Keep a Changelog entries for the current branch and add them under [Unreleased]
allowed-tools: Bash(git diff:*), Bash(git log:*), Bash(git merge-base:*), Bash(git status:*), Read, Edit
---

Draft `CHANGELOG.md` entries for the changes on this branch.

1. Find the base: `git merge-base HEAD origin/main`. Review `git log --oneline <base>..HEAD` and `git diff <base>...HEAD`.
2. Skip purely internal changes (CI, formatting, refactors with no behavior change). If nothing user-visible changed, say so and stop; the PR then needs the `skip-changelog` label.
3. For each user-visible change, write one entry under `## [Unreleased]` in the right group: `### Added`, `### Changed`, `### Deprecated`, `### Removed`, `### Fixed`, `### Security`. Create a group only if it has entries, keeping the standard order.
4. Entries: one line, present tense, written for the user, naming where it happened (file, module, endpoint or command). Prefix breaking changes with `**BREAKING:**`. Don't paste commit messages.
5. Don't duplicate entries that already exist, and never edit released version sections.
6. Show the final entries. Don't commit unless asked.

$ARGUMENTS
