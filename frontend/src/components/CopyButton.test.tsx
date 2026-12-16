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
})
