import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Countdown from './Countdown'

describe('Countdown', () => {
  // Fake timers: the test moves the clock forward instead of waiting for real.
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-16T12:00:00Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('counts down and calls onExpire at 0', () => {
    const onExpire = vi.fn()
    render(<Countdown expiresAt="2026-12-16T12:10:00Z" onExpire={onExpire} />)
    expect(screen.getByRole('timer')).toHaveTextContent('Expires in 10:00')

    act(() => vi.advanceTimersByTime(19_000))
    expect(screen.getByRole('timer')).toHaveTextContent('Expires in 9:41')
    expect(onExpire).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(10 * 60 * 1000))
    expect(onExpire).toHaveBeenCalled()
  })
})
