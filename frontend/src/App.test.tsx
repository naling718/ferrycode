import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('App routing', () => {
  it('shows the brand and the share page at /', () => {
    renderAt('/')
    expect(screen.getByText('TossShare')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Share a file' })).toBeInTheDocument()
  })

  it('shows the claim page for a link with a code', () => {
    renderAt('/claim/K7PQ')
    expect(screen.getByRole('heading', { name: 'Claim a file' })).toBeInTheDocument()
  })

  it('switches to the claim page when the Claim File tab is clicked', async () => {
    renderAt('/')
    await userEvent.click(screen.getByRole('link', { name: 'Claim File' }))
    expect(screen.getByRole('heading', { name: 'Claim a file' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Claim File' })).toHaveAttribute('aria-current', 'page')
  })
})
