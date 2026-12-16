import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import CopyButton from './CopyButton'

describe('CopyButton', () => {
  it('copies the text and says Copied', async () => {
    // userEvent.setup() gives the page a working fake clipboard.
    const user = userEvent.setup()
    render(<CopyButton text="K7PQ" />)

    await user.click(screen.getByRole('button', { name: 'Copy code' }))

    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toBe('K7PQ')
  })

  it('tells screen readers what it copies, and copies it', async () => {
    const user = userEvent.setup()
    render(<CopyButton text="https://flashshare.example/receive/K7PQ" what="link" />)

    const button = screen.getByRole('button', { name: 'Copy link' })

    await user.click(button)
    expect(await navigator.clipboard.readText()).toBe('https://flashshare.example/receive/K7PQ')
  })

  it('as an icon, still has a name for screen readers and a tooltip, and says Copied', async () => {
    const user = userEvent.setup()
    render(<CopyButton text="K7PQ" look="icon" />)

    const button = screen.getByRole('button', { name: 'Copy code' })
    expect(button).toHaveAttribute('title', 'Copy code')
    await user.click(button)

    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toBe('K7PQ')
  })
})
