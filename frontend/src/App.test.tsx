import { render, screen } from '@testing-library/react'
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
  it('shows the share page at /', () => {
    renderAt('/')
    expect(screen.getByRole('heading', { name: 'Share a file' })).toBeInTheDocument()
  })

  it('shows the claim page for a link with a code', () => {
    renderAt('/claim/K7PQ')
    expect(screen.getByRole('heading', { name: 'Claim a file' })).toBeInTheDocument()
  })

  it('shows the register page at /register', () => {
    renderAt('/register')
    expect(screen.getByRole('heading', { name: 'Create an account' })).toBeInTheDocument()
  })

})
