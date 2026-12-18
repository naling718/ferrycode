# Ferrycode frontend spec

Status: **Confirmed**. 

This file says what each screen does, which endpoints it calls, and every state it can be in. It is the checklist each feature is built and reviewed against: a screen is done when every acceptance criterion under it has a passing test or has been checked by hand.

The API itself is described by `frontend/openapi.json`. This spec only adds what the spec cannot say: behaviour, wording, and edge cases.


## Layout
- The top: 
  - top left: the brand mark (the cobalt ticket with a bolt, the same as the favicon) and Ferrycode
  - top right: 
    - haven't logged in: nothing. A "Log in" button here would suggest an account is needed to send or receive; the only way in is "Log in to save your history." at the bottom
    - logged in: the user's email. Hovering on PC, or clicking or tapping anywhere, opens a small menu with Log out. Keyboard: Tab to the email, Enter opens the menu, Escape closes it
- The headline, centred above the tabs on both tabs (left-aligned on phones), the page's only `<h1>`, semibold (not bold), 24 px on phones and 30 px on wider screens: "Get a file off any computer, without logging into anything". Each tab's own title ("Send a file", "Receive a file") is a hidden `<h2>` under it
- The middle:
  - first line (tab): Send file (↑), Receive file (↓). The selected tab is a raised white button with a border and shadow; the other lights up on hover, so both clearly read as buttons. Each tab is a link (`/` and `/receive`) styled as a tab, so `/receive/<code>` links and QR codes open the Receive tab, and refresh and Back keep the tab
  - below: the Share and Receive features area. A share result stays when the user switches tabs and back, and after a refresh (D7)
- Under the tool, three selling points (a section titled "Why Ferrycode" for screen readers), side by side on wide screens and stacked on phones, each with a small cobalt line icon on a white tile, to the left of its words and vertically centred on them:
  - **Skip the email-to-yourself**: No signing in to email or chat apps, no adding contacts. (laptop icon)
  - **Easy to receive**: Type 4 characters, scan the QR code, or open the link. (QR icon)
  - **Gone in 10 minutes**: The code stops working after 10 minutes. (stopwatch icon)
  Every claim must be true of the backend. It says "the code stops working", never "the file is deleted": a logged-in sender's file stays in History for 7 days.
- The bottom: 
  - logged in: History (section 4), shown under both tabs
  - haven't logged in: only the line "No account needed to send or receive files. Log in to save your history." (the second sentence is the link; no title, no box), which opens the same dialog
- There is only one page. Log in and Sign up are forms in a dialog over it, not pages.


## Words: the UI and the API differ

| The user sees | The API and the code say |
|---|---|
| Send a file | share (`POST /file/share`, `shareFile`) |
| Receive a file | claim (`/file/claim/{code}`, `getClaimInfo`) |
| "Expires after one use" (One-time) / Unlimited | `ONCE` / `UNLIMITED` |

Visible text uses send and receive, because a person sends a file to themselves or someone else; the backend says share and claim. Code keeps the backend's words, so it matches `openapi.json`.

## Visual design

The full direction is in `design/DIRECTION.md`. In short:

- **Idea:** a counter ticket. You hand a file over and get a printed ticket back. Clean and light, with the ticket as the one strong shape.
- **Colours:** cool light grey ground `#ECEFF3`, white paper `#FFFFFF`, near-black ink `#15181E`, muted text `#5B6270`, lines `#C9CFD8`, cobalt signal `#2F55D4`. Cobalt is for actions and focus only; red is kept for errors and the PDF label. Amber (`#92400E` on `#FEF3C7`) is for time running out: the countdown pill. The ticket's stub is tinted `#F5F7FA`. Codes and timers use monospace tabular numbers so digits don't shift.
- **File icons:** our own drawing in the style file managers use: a white page with a folded corner and a coloured label showing the file's extension in capitals (at most 4 letters, "FILE" when there is none). The colour shows the kind: PDF red, documents blue, spreadsheets green, slides orange, archives amber, images teal, video purple, audio pink, code slate, anything else grey (tokens `--color-kind-*`, white text at 4.5:1 or more). 56 px on Send and Receive; History rows start at 40 px. Screen readers hear the kind ("PDF file"), not the label.
- **Type:** Martian Mono for codes, sizes and the timer (data a person reads or types), Commissioner for everything else. Both self-hosted (OFL), no requests to Google.
- **Background:** the grey ground with a soft cobalt glow behind the headline and tool, and a fainter one low on the left (`.page-glow` in `index.css`, made from the signal token with `color-mix`). Chosen over a perforation pattern and over plain grey (preview: `design/background-preview.html`).
- **The ticket:** white paper with serrated top and bottom edges and dashed tear lines between its parts.
- **Motion:** the ticket prints down in about 400 ms, Copied ticks. Nothing else moves. With reduced motion, everything appears in place.
- **Tokens:** every colour and font is a Tailwind theme token in `frontend/src/index.css`. Components use the tokens (`bg-signal`), never raw colours.

## Facts from the backend that shape the UI

| Fact | Where it matters |
|---|---|
| Claim codes are 4 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no I, O, 0 or 1) | Claim input |
| The backend does **not** uppercase codes: `k7pq` gives 404 | Claim input must uppercase |
| A code expires 10 minutes after sharing (`expiresAt` in the share response) | Share countdown |
| `GET /file/claim/{code}` does not use up a code; `POST` does (for ONCE) | Claim must never auto-download |
| Rate limits per 5 minutes: 60 claim requests (GET and POST both count; high because a whole school often shares one IP address), 30 shares, 10 login or register attempts | Error messages, Claim flow |
| Daily upload limit: 500 MB per IP address, or 2 GB per account when logged in, counted from the first upload for 24 hours. Over it, a share gets a 429 whose message says the limit and when to try again | Share error |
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
| D4 | After registering | Log in automatically with the same email and password, then close the dialog | One less form for the user. Costs a second request (`/auth/login`). |
| D5 | Default claim mode | **Unlimited**: the "Expires after one use" checkbox is unticked by default | More convenient, for example sending a file to several of your own devices. The cost: anyone who sees the code in those 10 minutes can also download the file. Users who want that protection turn the switch on. |
| D6 | Telling shared and received files apart in History | **An arrow and a word on each row** (↗ Sent, ↙ Received), not tabs (All / Sent / Received) | History only holds 7 days, so the list is usually short and one glance down the arrows is enough. Tabs add a control that is rarely needed, make the area heavier, and hide half the files, which can look like something is missing. If lists often grow past about 15 rows, tabs can be added later without changing the rows. |
| D7 | Keeping the last share across a refresh | **sessionStorage** (`ferrycode.lastShare`), the same as the token (D1). An expired ticket is kept too, and shown as expired, until "Send another file" | A refresh would otherwise lose the code while it still works. sessionStorage is cleared when the tab or browser closes, so the next person on a shared computer never sees it. localStorage would keep it after closing; the code in the address (`/shared/K7PQ`) would put it in the browser history. The stored value is checked field by field, and a broken one counts as nothing. |

## Rules for every screen

- **Errors:** show `ApiRequestError.message` as plain red text (no box) in an element with `role="alert"`. Status 0 means the server could not be reached (the message already says so).
- **Form fields:** each field's problem is shown under it in red text, with a red border and `aria-invalid`. A field is checked when the user leaves it, then live on every keystroke, so the message disappears as soon as it is fixed. Submitting shows every problem and moves the focus to the first one, without sending. Messages: "Email is required.", "Enter a valid email address.", "Password is required.", "Password must be 8 to 72 characters." (Sign up only), "Passwords don't match."
- **Loading:** while a request runs, its button is disabled and its label changes (for example "Sending…"). No double submits.
- **Session expired:** any 401 on a call that sent a token clears the token and opens the Log in dialog with the message "Your session expired. Please log in again."
- **Startup:** if a token is stored, call `GET /api/v1/me` to get the email. A 401 clears the token.
- **Mobile:** Every screen must work at 360 px wide.
- **Accessibility:** every input has a visible `<label>`, everything works with the keyboard, and after a success the focus moves to the result's heading.
- **Sizes and dates:** sizes as `1.2 MB`, dates in the user's locale.
- **Unknown URL:** a "Page not found" screen with a link to Send.

---

## 1. Send (`/`)

**Purpose:** upload a file without logging in and get a code to receive it on another device.

**Calls:** `POST /api/v1/file/share` (multipart: `file`, `mode`). The token is sent if logged in, so the share is saved to history.

| State | What the user sees |
|---|---|
| Empty | A drop area with a round + icon: "Click to upload or drag a file here"; hovering anywhere on the dashed box tints all of it pale cobalt, like dragging a file over it (a real file input with a visible label; tapping it on a phone opens the file picker). Below it an "Expires after one use" checkbox, unticked by default (D5): unticked is Unlimited, ticked is One-time. Send button disabled. The checkbox is centred above the Send button, which has a narrower, centred width (at most 384 px; full width on phones); the checkbox label is small (14 px), smaller than the 16 px tabs. It is a checkbox, not a switch: switches are for settings that act at once, and this option only applies when Send is pressed. |
| Dragging over | The drop area is highlighted |
| File chosen | The drop area is replaced by the file: a preview for images, otherwise its file icon, then name, size and Remove. Send button enabled |
| Uploading | Button shows "Sending…" and is disabled |
| Shared | A printed ticket in 2 parts, split by one dashed tear line. **Main ticket** (everything for picking the file up): "Your code" with the countdown as an amber pill beside it; the code in large monospace letters, centred, with a small copy icon just to its right (a ✓ once copied; tooltip and screen-reader name "Copy code"); the link `<site>/receive/<code>` as a bar with its own "Copy", centred at the Send button's narrower width (at most 384 px) (shown without "https://", and the site name is cut with "…" before `/receive/<code>` ever is); the QR code. **Stub** (grey tint): file icon, name and size on one row, plus a "One-time" tag for One-time codes only. Below the ticket only "Send another file". No "saved to history" note: the file appears in History straight away, and its title says how long files are kept |
| Expired | When the countdown reaches 0, the ticket keeps its shape: the top shows only "This code has expired." (no code, link or QR code: they would lead nowhere, and the focus moves to the message), the stub below stays as it was so it's clear which file it was for, then "Send another file" |
| Error | The message, and the chosen file is kept so the user can retry |

| Edge case | Behaviour |
|---|---|
| A file is dropped instead of chosen | Same as choosing it, including the checks below |
| Several files dropped or chosen | "Drop one file at a time". None of them is kept |
| File over 50 MB | Rejected before upload: "File must be at most 50 MB" (no request sent) |
| Empty file (0 bytes) | Rejected before upload: "File must not be empty" |
| 429 | Message shown. Retrying is allowed. For the daily upload limit the message is the backend's, e.g. "You've reached your daily upload limit (500 MB). Try again in about 3 hours, or log in for a higher limit." |
| 503 storage down | Message shown ("Storage is temporarily unavailable") |

Acceptance criteria:
- [ ] Send is disabled until a file is chosen
- [ ] Files over 50 MB and empty files are rejected without a request
- [ ] Dropping a file selects it, like choosing one
- [ ] Dropping several files shows "Drop one file at a time"
- [ ] The "Expires after one use" checkbox (no description) is off by default, and the share is sent as Unlimited unless it is turned on
- [ ] A successful share shows the ticket: code, countdown, file, link and QR code
- [ ] A chosen image shows a preview; other files show an icon for their type
- [ ] Copy next to the code copies the code, Copy in the link bar copies the full link, and each says "Copied" (screen readers hear "Copy code" and "Copy link")
- [ ] A One-time code is marked "One-time" on the stub; an Unlimited code has no mark
- [ ] The countdown reaches 0 and shows the expired state
- [ ] After a refresh, the last ticket is shown again (expired ones as expired) until "Send another file" or the tab closes (D7)
- [ ] Server errors show the backend message and keep the chosen file

## 2. Receive (`/receive` and `/receive/:code`)

**Purpose:** enter a code (or open a link or QR code) and download the file.

**Calls:** `GET /api/v1/file/claim/{code}` to preview, then `POST /api/v1/file/claim/{code}` to download (D2). The token is sent if logged in, so the claim is saved to history.

| State | What the user sees |
|---|---|
| Enter code | 4 code boxes (one real input drawn as 4 boxes, so paste and screen readers work). No button: the code is looked up by itself when the 4th character is in |
| Checking | "Checking…" under the boxes; the field is read-only (keeps the focus) |
| Found | File name, size, for One-time codes the note "One-time: this code stops working after you download" (Unlimited codes get no note: it is the normal case), Download button |
| Downloading | Button shows "Downloading…" and is disabled |
| Downloaded | "Downloaded <file name>." For One-time: "This code has now been used." For Unlimited: Download stays available |
| Not found | The backend message, plus: "The code may be wrong, expired, or already used." The code stays in the boxes, with the focus, to be fixed |
| Error | The message, and a "Try again" button (for 429, 503 or no connection, the code itself may be fine) |

| Edge case | Behaviour |
|---|---|
| Lowercase or spaces typed | Uppercased and spaces removed as the user types |
| Characters not in the code alphabet (I, O, 0, 1, symbols) | Not accepted by the input, and "Codes never use I, O, 0 or 1." appears until the next valid character |
| The same 4 characters again | Not looked up a second time (each lookup counts against the rate limit) |
| A pasted code | Cleaned and looked up straight away |
| Opened from a link `/receive/K7PQ` | The code is filled in and the preview loads by itself. **The download never starts by itself**: for One-time codes that would use the code up, for example when a link preview bot opens the URL |
| One-time code claimed by someone else between preview and download | The POST returns 404: show the Not found state |
| 429 | Message shown. Each claim uses 2 of the 60 requests per 5 minutes |

Acceptance criteria:
- [ ] The input uppercases, strips spaces and rejects characters outside the alphabet
- [ ] The 4th character starts the lookup by itself, and the same code is never looked up twice
- [ ] `/receive/K7PQ` fills in the code and shows the preview without downloading
- [ ] Download saves the file with its original name
- [ ] One-time: after download the page says the code is used
- [ ] 404 shows the not-found explanation and lets the user try another code

## 3. Log in and Sign up (a dialog over the home page)

**Purpose:** log in or create an account without leaving the page, so a file being shared or claimed is not lost.

The dialog opens from "Log in to save your history." at the bottom (there is no login button at the top), or by itself when a session expires. It has no URL of its own. It always opens on the Log in form, and the two forms switch inside the dialog:
- Under the Log in form: "Don't have an account? Sign up"
- Under the Sign up form: "Already have an account? Log in"

Switching forms keeps the email the user has typed and clears any error. The note under both forms: "You don't need an account to send or receive files."

Dialog behaviour:
- Opening it moves the focus to the email input. Tab stays inside the dialog while it is open.
- Escape, a Close button, or a click outside closes it, and the focus goes back to the button that opened it.
- Closing it changes nothing on the page behind it: the chosen tab, a chosen file and a share result all stay.
- While a request is running, the dialog cannot be closed.
- On mobile it fills the screen width.

### 3a. Log in form

**Calls:** `POST /api/v1/auth/login`, then `GET /api/v1/me`.

| State | What the user sees |
|---|---|
| Form | Email, password with a "Show password" eye button, Log in button, "Don't have an account? Sign up" |
| Submitting | "Logging in…", button disabled |
| Error | The message (for example "Invalid email or password"). The email stays filled in, the password is cleared |

On success: store the token (D1), close the dialog, show the email at the top right and the History list at the bottom.

**Toast** (feedback after the account changes): a dark pill at the bottom centre says "Logged in as <email>", "Account created. You're logged in." or "Logged out". It fades in, closes by itself after 4 seconds (the timer pauses while the mouse is over it) and has a × to close it early. It sits in an always-present `role="status"` area, so screen readers announce it without the focus moving. Nothing is shown after a failed log in or sign up: the dialog shows the error instead.

The token is added to every request by the API client (a middleware), so Share and Receive are saved to History without code of their own. A 401 on a request that carried a token clears it (the session expired rule). At startup, a stored token that the backend refuses logs out quietly, without the session expired message.

### 3b. Sign up form

**Calls:** `POST /api/v1/auth/register`, then log in (D4).

| State | What the user sees |
|---|---|
| Form | Email, password with the hint "8 to 72 characters", Confirm password, Create account button, "Already have an account? Log in". One eye button shows or hides both password fields |
| Submitting | "Creating account…", button disabled |
| Error | The message. For 409 ("Email is already registered"), "Log in instead" switches to the Log in form with the email kept. Both password fields are cleared |
| Passwords don't match | "Passwords don't match", nothing sent |

### 3c. Log out

From the menu on the email: forget the token, stay on the page. With a mouse, hovering opens the menu and the click that usually follows keeps it open (a second click closes it); on touch screens a tap opens it. The top right is empty again and the bottom shows "Log in to save your history.".

Acceptance criteria:
- [ ] Logged out, there is no login button at the top; the text link "Log in to save your history." opens the dialog on the Log in form
- [ ] "Sign up" and "Log in" links switch forms inside the dialog and keep the email
- [ ] Escape closes the dialog and the focus returns to the button that opened it
- [ ] A share result on the page is still there after the dialog closes
- [ ] Wrong credentials show the backend message and clear the password
- [ ] A password shorter than 8 characters is rejected before sending
- [ ] Passwords that don't match are rejected before sending
- [ ] The eye button shows and hides the password (both fields on Sign up)
- [ ] 409 shows the message, and "Log in" switches to the Log in form
- [ ] Log in or sign up success closes the dialog and shows the email and History
- [ ] Log out forgets the token and shows the logged-out top bar and bottom area
- [ ] A toast confirms log in ("Logged in as <email>"), sign up and log out, and closes by itself after 4 seconds

## 4. History (bottom of the home page, under both tabs)

**Purpose:** see and download what you shared or claimed in the last 7 days.

**Calls:** `GET /api/v1/me/history`, and `GET /api/v1/me/history/{id}/file` to download (D2, with the token).

Only for logged-in users. When logged out, this area is only the line "No account needed to send or receive files. Log in to save your history." (the second sentence is the link; no title or box: it should stay light), which opens the Log in dialog. Logged in, beside the title: "· Files are kept for 7 days".

| State | What the user sees |
|---|---|
| Loading | "Loading your history…" |
| Empty | "Nothing here yet. Files you send or receive while logged in will appear here." |
| List | Newest first. Each row: file icon (40 px), file name (cut with "…" when long, full name on hover), then an arrow and "Sent" (↗, went out) or "Received" (↙, came in) · size · date and time in the reader's locale, and a download icon button (tooltip "Download"; screen readers hear "Download <file name>") button named after the file for screen readers |
| Downloading | That row's icon becomes a turning circle (tooltip "Downloading…"); the other Download buttons wait until it finishes |
| Error | The message and a Retry button |

| Edge case | Behaviour |
|---|---|
| Item removed by the cleanup job after the list loaded | Download returns 404: like a wrong code on Receive, the message in red, then "The file may have expired and been removed. Your history has been updated." in grey; the list reloads |
| Token expired while on the page | Session expired rule (see "Rules for every screen") |
| A share or claim succeeds while logged in | The list reloads, so the new item appears straight away |

Acceptance criteria:
- [ ] Logged out users see "Log in to save your history.", and it opens the Log in dialog
- [ ] A new share or claim appears in the list without a page refresh
- [ ] The empty state shows when the list is empty
- [ ] Items show type, name, size and date
- [ ] Download saves the file with its original name
- [ ] A failed load shows the message and Retry works

---

## Out of scope for now

Several files at once, password reset, deleting history items, dark mode, other languages.

## Open questions for the backend

1. **Codes are case-sensitive.** The frontend uppercases them, but someone using curl or another client can still get a 404 for `k7pq`. Should the backend normalise codes too?
2. **`Retry-After` is exposed in CORS but never sent.** Either send it on 429 (the UI could then say "try again in 3 minutes") or remove it from the CORS settings.
3. **The 404 for a claim doesn't say why** (wrong, expired or already used). That is arguably safer, since it reveals nothing about which codes exist. Keep as is?
4. **The 429 message is generic** ("Too many requests") for the request rate limits. The daily upload limit already has its own message; the others could follow.

## Build order

1. API functions for every endpoint, with tests (`frontend/src/api/`)
2. Share
3. Receive
4. Auth: token storage, the Log in and Sign up dialog, the user menu, session expiry
5. History
6. Polish: not-found page, mobile check, accessibility pass
