# Lightstream frontend spec

Status: **Confirmed**. 

This file says what each screen does, which endpoints it calls, and every state it can be in. It is the checklist each feature is built and reviewed against: a screen is done when every acceptance criterion under it has a passing test or has been checked by hand.

The API itself is described by `frontend/openapi.json`. This spec only adds what the spec cannot say: behaviour, wording, and edge cases.


## Layout
- The top: 
  - top left: TossShare(brandname)
  - top right: 
    - haven't logged in: Log in/register
    - logged in: logging in email (hover and can click log out)
- The middle:
  - first line (tab): Share File, Claim File
  - below: Share file and Claim file features area
- The bottom: 
  - logged in: history
  - haven't logged in: Log in to save your file history (click and redirect)


## Facts from the backend that shape the UI

| Fact | Where it matters |
|---|---|
| Claim codes are 4 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no I, O, 0 or 1) | Claim input |
| The backend does **not** uppercase codes: `k7pq` gives 404 | Claim input must uppercase |
| A code expires 10 minutes after sharing (`expiresAt` in the share response) | Share countdown |
| `GET /file/claim/{code}` does not use up a code; `POST` does (for ONCE) | Claim must never auto-download |
| Rate limits per 5 minutes: 10 claim requests (GET and POST both count), 30 shares, 10 login or register attempts | Error messages, Claim flow |
| Files are at most 50 MB | Share validation |
| A JWT lasts 1 hour (`expiresIn` = 3600 seconds) | Auth |
| Register returns the new user, not a token | Register flow (D4) |
| There is no logout endpoint: the JWT is stateless | Logout = forget the token |
| History keeps items 7 days, newest first | History |
| Every error body is `ApiError { status, error, message }` | All screens |

## Decisions

| # | Decision | Recommendation | Why |
|---|---|---|---|
| D1 | Where the JWT is kept | **sessionStorage** | The app is for public computers. sessionStorage survives a page refresh but is cleared when the tab or browser closes, so a forgotten tab on a library PC logs out by itself. localStorage would keep the user logged in on that PC; memory only would log out on every refresh. Like localStorage, it can be read by injected scripts (XSS), so no `dangerouslySetInnerHTML` and no untrusted HTML anywhere. An httpOnly cookie would be safer but needs backend changes and CSRF protection: out of scope for now. |
| D2 | How downloads work | `fetch` the file as a Blob, then save it through a temporary object URL and an `<a download>` click | `POST /claim` and the authenticated history download cannot be done by a plain link (a link can't send POST or an `Authorization` header). Up to 50 MB in memory is acceptable. |
| D3 | QR code | Add the `qrcode.react` library | Generating QR codes by hand is not worth it. It renders an SVG, no network calls. |
| D4 | After registering | Log in automatically with the same email and password, then go to History | One less form for the user. Costs a second request (`/auth/login`). |

## Rules for every screen

- **Errors:** show `ApiRequestError.message` in an element with `role="alert"`. Status 0 means the server could not be reached (the message already says so).
- **Loading:** while a request runs, its button is disabled and its label changes (for example "Sharing…"). No double submits.
- **Session expired:** any 401 on a call that sent a token clears the token and goes to `/login` with the message "Your session expired. Please log in again."
- **Startup:** if a token is stored, call `GET /api/v1/me` to get the email. A 401 clears the token.
- **Mobile:** Every screen must work at 360 px wide.
- **Accessibility:** every input has a visible `<label>`, everything works with the keyboard, and after a success the focus moves to the result's heading.
- **Sizes and dates:** sizes as `1.2 MB`, dates in the user's locale.
- **Unknown URL:** a "Page not found" screen with a link to Share.

---

## 1. Share (`/`)

**Purpose:** upload a file without logging in and get a code to claim it on another device.

**Calls:** `POST /api/v1/file/share` (multipart: `file`, `mode`). The token is sent if logged in, so the share is saved to history.

| State | What the user sees |
|---|---|
| Empty | File picker, mode choice (One-time, selected by default, or Unlimited), Share button disabled |
| File chosen | File name and size, Share button enabled |
| Uploading | Button shows "Sharing…" and is disabled |
| Shared | The code in large monospace letters, a Copy button, the link `<site>/claim/<code>`, its QR code, the mode, and a countdown to `expiresAt`. If logged in: "Saved to your history for 7 days." A "Share another file" button |
| Expired | When the countdown reaches 0: "This code has expired." and "Share another file" |
| Error | The message, and the chosen file is kept so the user can retry |

| Edge case | Behaviour |
|---|---|
| File over 50 MB | Rejected before upload: "File must be at most 50 MB" (no request sent) |
| Empty file (0 bytes) | Rejected before upload: "File must not be empty" |
| 429 | Message shown. Retrying is allowed |
| 503 storage down | Message shown ("Storage is temporarily unavailable") |

Acceptance criteria:
- [ ] Share is disabled until a file is chosen
- [ ] Files over 50 MB and empty files are rejected without a request
- [ ] One-time is the default mode
- [ ] A successful share shows the code, link, QR code and countdown
- [ ] Copy puts the code on the clipboard and says "Copied"
- [ ] The countdown reaches 0 and shows the expired state
- [ ] Server errors show the backend message and keep the chosen file

## 2. Claim (`/claim` and `/claim/:code`)

**Purpose:** enter a code (or open a link or QR code) and download the file.

**Calls:** `GET /api/v1/file/claim/{code}` to preview, then `POST /api/v1/file/claim/{code}` to download (D2). The token is sent if logged in, so the claim is saved to history.

| State | What the user sees |
|---|---|
| Enter code | A code input and a Find button, enabled at 4 characters |
| Checking | "Checking…" |
| Found | File name, size, mode ("One-time: this code stops working after you download" or "Unlimited until it expires"), Download button |
| Downloading | Button shows "Downloading…" and is disabled |
| Downloaded | "Downloaded <file name>." For One-time: "This code has now been used." For Unlimited: Download stays available |
| Not found | The backend message, plus: "The code may be wrong, expired, or already used." and a way to enter another code |
| Error | The message, and a retry |

| Edge case | Behaviour |
|---|---|
| Lowercase or spaces typed | Uppercased and spaces removed as the user types |
| Characters not in the code alphabet (I, O, 0, 1, symbols) | Not accepted by the input |
| Opened from a link `/claim/K7PQ` | The code is filled in and the preview loads by itself. **The download never starts by itself**: for One-time codes that would use the code up, for example when a link preview bot opens the URL |
| One-time code claimed by someone else between preview and download | The POST returns 404: show the Not found state |
| 429 | Message shown. Each claim uses 2 of the 10 requests per 5 minutes |

Acceptance criteria:
- [ ] The input uppercases, strips spaces and rejects characters outside the alphabet
- [ ] `/claim/K7PQ` fills in the code and shows the preview without downloading
- [ ] Download saves the file with its original name
- [ ] One-time: after download the page says the code is used
- [ ] 404 shows the not-found explanation and lets the user try another code

## 3. Log in (`/login`)

**Purpose:** log in on your own device to see your history.

**Calls:** `POST /api/v1/auth/login`, then `GET /api/v1/me`.

| State | What the user sees |
|---|---|
| Form | Email, password, Log in button, link to Sign up |
| Submitting | "Logging in…", button disabled |
| Error | The message (for example "Invalid email or password"). The email stays filled in, the password is cleared |

Behaviour:
- On success, store the token (D1) and go to the page in `?next=` if present, otherwise `/history`.
- Visiting `/login` while logged in goes to `/history`.
- The note under the form: "You don't need an account to share or claim files."

Acceptance criteria:
- [ ] Wrong credentials show the backend message and clear the password
- [ ] Success stores the token and goes to `?next=` or `/history`
- [ ] The nav bar shows the email and Log out after login
- [ ] Log out forgets the token and goes to `/`

## 4. Register (`/register`)

**Purpose:** create an account.

**Calls:** `POST /api/v1/auth/register`, then log in (D4).

| State | What the user sees |
|---|---|
| Form | Email, password with the hint "8 to 72 characters", Create account button, link to Log in |
| Submitting | "Creating account…", button disabled |
| Error | The message. For 409 ("Email is already registered"), also a link to Log in |

Acceptance criteria:
- [ ] A password shorter than 8 characters is rejected before sending
- [ ] 409 shows the message and a link to Log in
- [ ] Success logs the user in and goes to `/history`

## 5. History (`/history`)

**Purpose:** see and download what you shared or claimed in the last 7 days.

**Calls:** `GET /api/v1/me/history`, and `GET /api/v1/me/history/{id}/file` to download (D2, with the token).

Only for logged-in users: when logged out, go to `/login?next=/history`.

| State | What the user sees |
|---|---|
| Loading | "Loading your history…" |
| Empty | "Nothing here yet. Files you share or claim while logged in appear here for 7 days." and a link to Share |
| List | Newest first. Each item: Shared or Claimed, file name, size, date, "Available for N more days", Download button |
| Downloading | That item's button shows "Downloading…" |
| Error | The message and a Retry button |

| Edge case | Behaviour |
|---|---|
| Item removed by the cleanup job after the list loaded | Download returns 404: show the message and reload the list |
| Token expired while on the page | Session expired rule (see "Rules for every screen") |

Acceptance criteria:
- [ ] Logged out users are sent to `/login?next=/history`
- [ ] The empty state shows when the list is empty
- [ ] Items show type, name, size, date and days left
- [ ] Download saves the file with its original name
- [ ] A failed load shows the message and Retry works

---

## Out of scope for now

Several files at once, drag and drop, password reset, deleting history items, dark mode, other languages.

## Open questions for the backend

1. **Codes are case-sensitive.** The frontend uppercases them, but someone using curl or another client can still get a 404 for `k7pq`. Should the backend normalise codes too?
2. **`Retry-After` is exposed in CORS but never sent.** Either send it on 429 (the UI could then say "try again in 3 minutes") or remove it from the CORS settings.
3. **The 404 for a claim doesn't say why** (wrong, expired or already used). That is arguably safer, since it reveals nothing about which codes exist. Keep as is?
4. **The 429 message is generic** ("Too many requests"). A message per limit would read better.

## Build order

1. API functions for every endpoint, with tests (`frontend/src/api/`)
2. Share
3. Claim
4. Auth: token storage, login, register, nav bar, session expiry
5. History
6. Polish: not-found page, mobile check, accessibility pass
