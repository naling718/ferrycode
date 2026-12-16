import { describe, expect, it } from 'vitest'
import { formatBytes, formatDateTime } from './format'

describe('formatBytes', () => {
  it.each([
    [0, '0 B'],
    [1023, '1023 B'],
    [1536, '1.5 KB'],
    [1_258_291, '1.2 MB'],
    [50 * 1024 * 1024, '50 MB'],
  ])('formats %i bytes as %s', (bytes, expected) => {
    expect(formatBytes(bytes)).toBe(expected)
  })
})

describe('formatDateTime', () => {
  it("follows the reader's locale", () => {
    expect(formatDateTime('2026-12-16T21:40:00Z', 'en-IE', 'Europe/Dublin')).toBe('16 Dec 2026, 21:40')
    expect(formatDateTime('2026-12-16T21:40:00Z', 'en-US', 'Europe/Dublin')).toBe('Dec 16, 2026, 9:40 PM')
  })
})
