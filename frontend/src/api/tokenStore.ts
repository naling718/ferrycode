/**
 * The login token (JWT), kept in sessionStorage (decision D1 in the spec): it survives a refresh
 * but is gone when the tab or browser closes, which suits shared and public computers.
 *
 * Components don't read sessionStorage themselves. They subscribe here, so when the token changes
 * (log in, log out, or a 401 clears it) every part of the page that cares updates at once.
 */

const STORAGE_KEY = 'flashshare.session'

/** Why the token was last cleared: so the page can say "Your session expired" instead of nothing. */
export type ClearReason = 'logout' | 'expired'

type Stored = { token: string; expiresAt: number }

const listeners = new Set<() => void>()
let lastClearReason: ClearReason | null = null

// sessionStorage exists in browsers, not in Node (some tests run there), and can throw in
// locked-down browser modes. Every access goes through these two helpers.
function read(): Stored | null {
  try {
    const raw = globalThis.sessionStorage?.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Stored) : null
  } catch {
    return null
  }
}

function write(value: Stored | null) {
  try {
    if (value) globalThis.sessionStorage?.setItem(STORAGE_KEY, JSON.stringify(value))
    else globalThis.sessionStorage?.removeItem(STORAGE_KEY)
  } catch {
    // Storage unavailable: the user stays logged in until the page is closed.
  }
  listeners.forEach((listener) => listener())
}

/** The token, or null if there is none or it has expired (no point sending a token the backend will refuse). */
export function getToken(): string | null {
  const stored = read()
  if (!stored) return null
  return Date.now() < stored.expiresAt ? stored.token : null
}

/** Stores a new token. expiresInSeconds comes from the login response (3600 = 1 hour). */
export function saveToken(token: string, expiresInSeconds: number) {
  lastClearReason = null
  write({ token, expiresAt: Date.now() + expiresInSeconds * 1000 })
}

export function clearToken(reason: ClearReason) {
  if (!read()) return
  lastClearReason = reason
  write(null)
}

export function getLastClearReason(): ClearReason | null {
  return lastClearReason
}

/** Calls listener whenever the token changes. Returns a function that stops listening (React's useSyncExternalStore uses both). */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
