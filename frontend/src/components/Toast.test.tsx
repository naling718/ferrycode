import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Toast from './Toast'

describe('Toast', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the message in a status area, so screen readers announce it', () => {
    render(<Toast message={{ text: 'Logged out', id: 1 }} onClose={() => {}} />)
    expect(screen.getByRole('status')).toHaveTextContent('Logged out')
  })

  it('keeps the status area on the page even when there is no message', () => {
    render(<Toast message={null} onClose={() => {}} />)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('closes by itself after 4 seconds', () => {
    vi.useFakeTimers()
    const onClose = vi.fn()
    render(<Toast message={{ text: 'Logged out', id: 1 }} onClose={onClose} />)

    act(() => vi.advanceTimersByTime(3900))
    expect(onClose).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(100))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('waits while the mouse is over it', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const onClose = vi.fn()
    render(<Toast message={{ text: 'Logged out', id: 1 }} onClose={onClose} />)

    await user.hover(screen.getByText('Logged out'))
    act(() => vi.advanceTimersByTime(10_000))
    expect(onClose).not.toHaveBeenCalled()

    await user.unhover(screen.getByText('Logged out'))
    act(() => vi.advanceTimersByTime(4000))
    expect(onClose).toHaveBeenCalled()
  })

  it('closes with its × button', async () => {
    const onClose = vi.fn()
    render(<Toast message={{ text: 'Logged out', id: 1 }} onClose={onClose} />)

    await userEvent.click(screen.getByRole('button', { name: 'Close message' }))
    expect(onClose).toHaveBeenCalledOnce()
  })
})
