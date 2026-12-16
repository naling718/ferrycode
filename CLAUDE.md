# CLAUDE.md — Project Rules for Lightstream

## Tech Stack
- Backend: Java 21, Spring Boot 4 (Jackson 3: `tools.jackson.*`, not `com.fasterxml.jackson.*`), Maven, PostgreSQL with Flyway migrations, Redis, S3-compatible storage (RustFS).
- Frontend: React 19, TypeScript 7, Tailwind CSS 4, React Router, Vitest, openapi-fetch.
- Do NOT install any new libraries or dependencies without asking me first.

## Project Structure
- Place route-level views in `frontend/src/pages/`.
- Place reusable UI pieces in `frontend/src/components/`.
- Route all backend requests through `frontend/src/api/` using our typed client.
- Place app-wide state that isn't a screen or a UI piece (for example the login state) in `frontend/src/auth/`.

## API Contract Rule
- The backend is the single source of truth. Always use the generated types from `frontend/src/api/schema.d.ts`.
- NEVER hand-write TypeScript types or interfaces for backend request/response payloads.
- If a backend endpoint or DTO changes: run `./mvnw test -Dtest=OpenApiContractTest -Dopenapi.update=true`
  from the repo root, then `npm run gen:api` in `frontend/`, then fix anything that no longer compiles.
- Never edit `frontend/openapi.json` or `frontend/src/api/schema.d.ts` by hand. Both are generated.

## Code Quality & Testing
- Every new or changed component or API function has tests. API tests pass a fake fetch via createApiClient({ fetch }).
- Query elements by accessible role (`getByRole`) and visible text (`getByText`), avoiding implementation details or test IDs.
- Before finishing any task, verify that `npm test`, `npm run lint`, and `npm run build` (plus `./mvnw test` for backend changes) all pass.

## Workflow & Communication
- Explain your implementation plan briefly and wait for confirmation before writing code.
- Keep changes small, focused, and easy to review.
- Explain any non-obvious syntax, TypeScript patterns, or architectural trade-offs clearly.

## Errors & UI States
- Every screen that calls the API handles loading, error and empty states.
- Show the user `ApiRequestError.message` (from `unwrap()` in `api/client.ts`); status 0 means the server was unreachable.
- Every form input has a visible `<label>`.

## Git
- Never commit or push without asking. Work on a feature branch, never directly on `main`.
- One logical change per commit, with a message that says why.