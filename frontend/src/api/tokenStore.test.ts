import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearToken, getLastClearReason, getToken, saveToken, subscribe } from './tokenStore'

describe('tokenStore', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-16T12:00:00Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps the token in sessionStorage until it expires', () => {
    saveToken('jwt-1', 3600)

    expect(getToken()).toBe('jwt-1')
    expect(sessionStorage.getItem('flashshare.session')).toContain('jwt-1')

    vi.advanceTimersByTime(3600 * 1000)
    expect(getToken()).toBeNull()
  })

  it('remembers why the token was cleared', () => {
    saveToken('jwt-1', 3600)
    clearToken('expired')

    expect(getToken()).toBeNull()
    expect(getLastClearReason()).toBe('expired')

    saveToken('jwt-2', 3600)
    expect(getLastClearReason()).toBeNull()
  })

  it('tells subscribers when the token changes, until they stop listening', () => {
    const listener = vi.fn()
    const stop = subscribe(listener)

    saveToken('jwt-1', 3600)
    clearToken('logout')
    expect(listener).toHaveBeenCalledTimes(2)

    stop()
    saveToken('jwt-2', 3600)
    expect(listener).toHaveBeenCalledTimes(2)
  })
})
