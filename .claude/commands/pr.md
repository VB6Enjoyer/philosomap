---
description: Write a PR title and description from the current branch, following the PR template
allowed-tools: Bash(git diff:*), Bash(git log:*), Bash(git merge-base:*), Bash(git status:*), Read
---

Write a pull request title and description for this branch. Don't open the PR; print the text.

1. Find the base: `git merge-base HEAD origin/main`. Review `git log --oneline <base>..HEAD` and `git diff <base>...HEAD`.
2. Title: Conventional Commits, `type(scope): short description`, imperative, lowercase, no trailing period, 72 characters or fewer. Add `!` for breaking changes.
3. Body: follow `.github/pull_request_template.md`.
   - **Summary**: what and why, in one or two sentences.
   - **Changes**: the same entries as `CHANGELOG.md` under `[Unreleased]`, grouped by Keep a Changelog category, each naming where the change happened. Drop empty categories.
   - **Testing**: only what was actually run, with the commands. Don't claim checks you didn't run.
   - **Breaking changes**: describe the break and the migration path, or `None.`
4. No AI attribution, no filler. If `CHANGELOG.md` has no matching entry, point that out.

$ARGUMENTS
