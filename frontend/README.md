# Lightstream frontend

React + TypeScript (Vite), Tailwind CSS, React Router, Vitest with React Testing Library.

## Run it

Start the backend first (see the root README), then:

```bash
npm install
npm run dev        # http://localhost:5173, /api calls are forwarded to the backend on :8080
```

| Command | What it does |
|---|---|
| `npm test` | Runs the tests once |
| `npm run lint` | Lints with oxlint |
| `npm run build` | Type-checks and builds to `dist/` |
| `npm run gen:api` | Regenerates `src/api/schema.d.ts` from `openapi.json` |

## The API contract

The backend is the source of truth for the API. The frontend never writes request or response types by hand.

1. The backend publishes its OpenAPI spec at `/v3/api-docs` (Swagger UI at `/swagger-ui.html`).
2. `openapi.json` in this folder is a committed copy. The backend test `OpenApiContractTest` fails if it no longer matches the controllers.
3. `npm run gen:api` turns it into TypeScript types in `src/api/schema.d.ts`.
4. `src/api/client.ts` makes typed calls with openapi-fetch, so a wrong URL or field name is a compile error.

After changing an endpoint or DTO in the backend:

```bash
./mvnw test -Dtest=OpenApiContractTest -Dopenapi.update=true   # from the repo root
cd frontend && npm run gen:api && npm run build                 # fix whatever no longer compiles
```

`gen:api` runs openapi-typescript through `npx` at a pinned version, because it needs TypeScript 5 and this project uses TypeScript 7.
