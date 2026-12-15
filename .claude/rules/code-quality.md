# Code quality

## Readability

- Optimize for the next reader. Clear beats clever; boring beats novel.
- Names say what a thing is or does. No single letters outside tiny loops, no unexplained abbreviations, no `data`/`tmp`/`handle` without a noun.
- Functions do one thing, stay short, and take few parameters. Extract when a block needs a comment to explain what it does.
- Return early to avoid deep nesting. Avoid boolean flag parameters; split the function instead.
- No magic numbers or strings: name them as constants.
- Prefer pure functions and explicit data flow over hidden state and side effects.

## Comments

- Code says _what_; comments say _why_: intent, trade-offs, constraints, links to the issue or spec.
- Never narrate the obvious (`// increment i`) or restate the code.
- Delete commented-out code; git remembers it.
- A `TODO` needs an owner or issue link and a reason. Don't leave bare TODOs.
- Public APIs get doc comments (purpose, params, returns, errors, one example when non-obvious).
- When you change code, update or remove the comments around it. A stale comment is a bug.

## Design

- Keep it simple (KISS) and don't build for hypothetical needs (YAGNI). Abstract on the third repetition, not the first.
- Follow the conventions already in the codebase over personal preference. Match the existing style, naming and structure.
- Keep modules cohesive and dependencies pointing one way. No circular imports.
- Prefer composition over inheritance and small interfaces over large ones.
- Reuse existing helpers and dependencies before writing new ones.

## Errors and edge cases

- Validate input at boundaries (user input, network, files, env). Trust internal callers.
- Fail fast with specific, actionable errors. Never swallow exceptions or return silent defaults that hide failures.
- Handle empty, null, huge, duplicate and concurrent cases deliberately.
- Don't log secrets or personal data. Log at the right level with enough context to debug.

## Formatting

- Let the formatter and linter decide style. Never hand-format against them.
- Don't mix formatting-only changes into functional commits.
