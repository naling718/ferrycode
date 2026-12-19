# Ferrycode

[![CI](https://github.com/naling718/ferrycode/actions/workflows/ci.yml/badge.svg)](https://github.com/naling718/ferrycode/actions/workflows/ci.yml)

Move a file from any computer to any device with a 4-character code, without logging in on that computer.

**Try it: [ferrycode.app](https://ferrycode.app)**

You are at a library or print-shop computer and need a file on your phone, or the other way round. Logging in to email or a chat app on a public computer is risky. With Ferrycode you upload the file, get a short code (also shown as a link and a QR code), and enter it on the other device within 10 minutes. Codes can be **one-time** or **unlimited**.

Accounts are optional. If you are logged in, everything you share or claim is kept in a **7-day history** that you can download from on your own devices.

This repository holds the whole project: a Spring Boot REST API, a React frontend ([`frontend/`](frontend/README.md)) and the production setup ([`deploy/`](docs/deploy.md)).

## Architecture

```mermaid
flowchart LR
    C[React app / curl] --> S
    subgraph S[Spring Boot app]
        direction TB
        F[Security filter: CORS, JWT] --> R[Rate-limit interceptor]
        R --> CT[Controllers] --> SV[Services]
        J[Scheduled cleanup jobs]
    end
    SV --> RD[(Redis<br/>claim codes, rate limits)]
    SV --> OS[(S3 storage<br/>file bytes)]
    SV --> PG[(PostgreSQL<br/>users, history)]
    J --> OS
    J --> PG
```

The live site runs the frontend on Cloudflare Pages. The API, PostgreSQL and Redis run with Docker Compose on one Hetzner server, behind Caddy, which handles HTTPS. Files go to AWS S3. [docs/deploy.md](docs/deploy.md) has the full setup.

Each store holds one kind of data:

| Store | Holds | Why |
|---|---|---|
| Redis | Claim codes (10-minute TTL), rate-limit counters | Built-in expiry and atomic commands (`SET NX`, `INCR`, Lua). The data is temporary. |
| Object storage (AWS S3 live, RustFS locally) | File bytes, up to 50 MB | Made for large blobs, shared by all instances. Both speak the S3 API, so switching is a config change. |
| PostgreSQL | Users, history | Data that must last and be queried, with constraints and indexes. Schema managed by Flyway. |

## Tech stack

**Backend:** Java 21 · Spring Boot 4 (Web MVC, Security, Data JPA, Data Redis, Validation, OAuth2 Resource Server) · Redis 7 · PostgreSQL 17 · Flyway · AWS SDK v2 (S3) with RustFS · JWT (HS256) · BCrypt · JUnit 5, Mockito, MockMvc, Testcontainers

**Frontend:** React 19 · TypeScript · Tailwind CSS 4 · React Router · openapi-fetch, with types generated from the backend's OpenAPI description · Vitest, React Testing Library

**Delivery:** Docker Compose · Caddy · GitHub Actions · Cloudflare Pages · Hetzner · AWS S3

## Run it locally

Requirements: Java 21, Docker and Node.js.

```bash
docker compose up -d          # Redis, RustFS and PostgreSQL
./mvnw spring-boot:run        # API on http://localhost:8080
```

In a second terminal, start the frontend:

```bash
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

Or use the API with curl:

```bash
echo hello > a.txt

# share (no login needed); mode is ONCE (default) or UNLIMITED
curl -F file=@a.txt -F mode=ONCE localhost:8080/api/v1/file/share
# {"claimCode":"K7PQ","mode":"ONCE","expiresAt":"..."}

# look at the share without using it up
curl localhost:8080/api/v1/file/claim/K7PQ
# {"fileName":"a.txt","size":6,"mode":"ONCE"}

# claim it
curl -X POST -OJ localhost:8080/api/v1/file/claim/K7PQ
```

With an account:

```bash
curl -H 'Content-Type: application/json' -d '{"email":"me@example.com","password":"password123"}' \
     localhost:8080/api/v1/auth/register
TOKEN=$(curl -s -H 'Content-Type: application/json' -d '{"email":"me@example.com","password":"password123"}' \
     localhost:8080/api/v1/auth/login | sed 's/.*"accessToken":"\([^"]*\)".*/\1/')

curl -H "Authorization: Bearer $TOKEN" -F file=@a.txt localhost:8080/api/v1/file/share
curl -H "Authorization: Bearer $TOKEN" localhost:8080/api/v1/me/history
```

## API

| Method and path | Login | Does | Main responses |
|---|---|---|---|
| `POST /api/v1/file/share` | Optional | Upload a file (`file`, `mode`), get a code | 201, 400, 401 (bad token), 413, 429, 503 |
| `GET /api/v1/file/claim/{code}` | No | File name, size and mode; does not use up the code | 200, 404, 429 |
| `POST /api/v1/file/claim/{code}` | Optional | Download the file (streamed) | 200, 404, 429 |
| `POST /api/v1/auth/register` | No | Create an account | 201, 400, 409, 429 |
| `POST /api/v1/auth/login` | No | Get a JWT, valid for 1 hour | 200, 400, 401, 429 |
| `GET /api/v1/me` | Yes | The current user, from the token | 200, 401 |
| `GET /api/v1/me/history` | Yes | My shared and claimed files, newest first | 200, 401 |
| `GET /api/v1/me/history/{id}/file` | Yes | Download a file from my history | 200, 401, 404 |

Every error uses the same JSON shape:

```json
{ "status": 404, "error": "Not Found", "message": "No share found for code ZZZZ" }
```

## How a share and a claim work

**Share:** the file is streamed to object storage under a random UUID key. A `ShareEntry` (file metadata + mode) is stored in Redis under a new random code with `SET NX EX`, so a live code is never overwritten. A logged-in sender also gets a SHARED history row. If any step fails, the code and the uploaded file are removed again (compensation, because Redis, S3 and PostgreSQL share no transaction).

**Claim:** the service reads the entry from Redis. For a one-time code, a Lua script deletes the code only if it still holds the value that was read, so exactly one claimer wins, even when two people claim at the same moment or the code has expired and been reused in between. A logged-in claimer gets a CLAIMED history row (best effort: the file is returned even if writing the row fails). The file is streamed from storage with `Content-Disposition: attachment`.

**Cleanup:** a file is deleted when nothing needs it any more.
- A scheduled job deletes expired history rows, and deletes a file when its last row is gone.
- A second job deletes stored files older than 30 minutes that no history row uses: anonymous shares, and files left behind by crashes.

## Design decisions

- **Login is optional.** The main use case is a public computer where you don't want to log in, so share and claim are public. Abuse is limited by rate limits, daily upload quotas, the 50 MB cap and short code lifetimes.
- **Claim is a POST.** It changes state (it can delete a one-time code), and link-preview bots fetch GET links automatically. The info endpoint is a GET because it only reads.
- **Codes:** 4 characters from a 32-letter alphabet without look-alikes (no 0/O or 1/I), from `SecureRandom`, about 1 million combinations. Claims are limited to 60 requests per 5 minutes per client: high enough for a classroom sharing one IP address, and far too few to guess a code.
- **Streaming:** uploads and downloads are streamed, so memory use doesn't grow with file size.
- **Stateless auth:** JWTs (HS256, 1 hour) are checked on every request; no sessions, so no CSRF risk and any instance can serve any request. Passwords are hashed with BCrypt. Login gives the same error for an unknown email and a wrong password.
- **History** stores its own copy of the file metadata (the Redis entry disappears after 10 minutes). Downloads look items up by id **and** owner, so another user's item returns 404 (no IDOR, and no hint that it exists).
- **Errors:** one `@RestControllerAdvice` maps exceptions to status codes. Redis or storage outages return 503; unexpected errors return a generic 500 and are logged.

## Configuration

The main limits live in `src/main/resources/application.properties`:

| Property | Default | Meaning |
|---|---|---|
| `ferrycode.file.ttl-minutes` | `10` | How long a code is valid |
| `spring.servlet.multipart.max-file-size` | `50MB` | Upload limit |
| `ferrycode.upload-quota.anonymous-per-day` | `500MB` | Daily upload total per IP address, not logged in |
| `ferrycode.upload-quota.user-per-day` | `2GB` | Daily upload total per account |
| `ferrycode.jwt.ttl` | `PT1H` | Token lifetime |
| `ferrycode.history.retention` | `P7D` | How long history is kept |
| `ferrycode.cleanup.interval` | `PT5M` | How often the cleanup jobs run |
| `ferrycode.cleanup.max-age` | `PT30M` | Age before an unused file counts as an orphan |

The secrets in that file are for local development only. In production the `prod` profile (`application-prod.properties`) reads every secret from the server's `deploy/.env` and refuses to start if one is missing; see [docs/deploy.md](docs/deploy.md).

## Tests

```bash
./mvnw test                   # backend; needs Docker for Testcontainers
cd frontend && npm test       # frontend
```

GitHub Actions runs the backend tests on every pull request and every push to `main`. They come in three layers:

- **Unit tests** (Mockito): service and job logic, including failure and compensation paths.
- **Web-layer tests** (`@WebMvcTest` with the real security config): routes, status codes, JSON, validation, login rules and rate-limit responses.
- **Integration tests** (`@SpringBootTest` with Testcontainers): real Redis, PostgreSQL and RustFS. These cover full flows (register, login, share, claim, history), both claim modes, the cleanup jobs with real files, the Lua script against a real Redis, and a wiring test that checks the scheduled jobs are registered.

## Known limits and next steps

- The rate limiter is a fixed window, and its `INCR` and `EXPIRE` are two commands. These should become one atomic step, and the 429 response should send `Retry-After`.
- With several instances, each cleanup job runs on every instance. ShedLock would make one instance run it.
- The orphan job lists the whole bucket. At scale, anonymous files should go under their own prefix with an S3 lifecycle rule.
- Tokens can't be revoked before they expire. Refresh tokens or a Redis denylist would add real logout.
- 4-character codes suit a small service. More traffic would need longer codes or per-code attempt limits, and anonymous uploads would need malware scanning.
- Downloads go through the app. Pre-signed URLs would let clients download straight from storage.
