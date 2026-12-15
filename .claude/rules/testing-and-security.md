# Testing and security

## Testing

- Every behavior change or bug fix ships with a test. For a bug, write the failing test first, then fix it.
- Test behavior and public interfaces, not implementation details.
- Tests are deterministic and independent: no real network, no shared state, no reliance on order or wall-clock time.
- One reason to fail per test; name tests as sentences describing the expected behavior.
- Cover the happy path, edge cases and error paths.
- Never skip, delete, loosen or `.only` a test to get green. Fix the cause or ask.

## Security

- Never hardcode or commit secrets; read them from the environment and document them in `.env.example`.
- Treat all external input as hostile: validate, sanitize, and use parameterized queries and safe APIs (no string-built SQL, shell commands or HTML).
- Apply least privilege to tokens, permissions and CI scopes.
- Add dependencies only when needed; prefer maintained, widely used ones, pin versions, and keep the lockfile committed.
- Don't weaken auth, validation, TLS or CORS to make something work.
