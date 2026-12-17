import type { ShareResult } from '../api/files'

/**
 * The last share, kept in sessionStorage (decision D7 in the spec), so a refresh doesn't lose the code.
 * Like the login token (D1): it survives a refresh, but is gone when the tab or browser closes,
 * so the next person on a shared computer never sees it.
 */

/**
 * What the ticket shows: the backend's response, plus the file's name and size, which the response
 * doesn't repeat. This is screen state, not an API type; the API part stays the generated ShareResult.
 */
export type SentFile = { share: ShareResult; fileName: string; size: number }

const STORAGE_KEY = 'flashshare.lastShare'

/**
 * The stored value is checked field by field: it comes from outside the app (an older version of
 * the app, or someone editing it in DevTools), so a broken one must not crash the page.
 */
function isSentFile(value: unknown): value is SentFile {
  if (typeof value !== 'object' || value === null) return false
  const { share, fileName, size } = value as Record<string, unknown>
  if (typeof share !== 'object' || share === null) return false
  const { claimCode, expiresAt, mode } = share as Record<string, unknown>
  return (
    typeof fileName === 'string' && typeof size === 'number' &&
    typeof claimCode === 'string' && typeof expiresAt === 'string' && !Number.isNaN(Date.parse(expiresAt)) &&
    (mode === 'ONCE' || mode === 'UNLIMITED')
  )
}

/**
 * The last share, or null. An expired one is still returned: the page shows it as expired, with the
 * file stub, until "Share another file" clears it.
 */
export function loadSent(): SentFile | null {
  try {
    const raw = globalThis.sessionStorage?.getItem(STORAGE_KEY)
    if (!raw) return null
    const value: unknown = JSON.parse(raw)
    return isSentFile(value) ? value : null
  } catch {
    // Unreadable JSON, or storage blocked: start with the empty Share page.
    return null
  }
}

/** Saves the last share, or clears it when given null ("Share another file"). */
export function saveSent(sent: SentFile | null) {
  try {
    if (sent) globalThis.sessionStorage?.setItem(STORAGE_KEY, JSON.stringify(sent))
    else globalThis.sessionStorage?.removeItem(STORAGE_KEY)
  } catch {
    // Storage unavailable: the ticket still works, it just won't survive a refresh.
  }
}
