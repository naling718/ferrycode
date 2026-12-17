const UNITS = ['B', 'KB', 'MB', 'GB']

/** A size for people to read: 1258291 → "1.2 MB". Uses 1024, like the backend's "50MB" limit. */
export function formatBytes(bytes: number): string {
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024
    unit++
  }
  const rounded = unit === 0 ? String(value) : value.toFixed(1).replace(/\.0$/, '')
  return `${rounded} ${UNITS[unit]}`
}

/** A date and time in the reader's own style, for example "16 Dec 2026, 21:40" in Ireland. locale is for tests. */
export function formatDateTime(iso: string, locale?: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(new Date(iso))
}
