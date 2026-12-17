import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'
import AuthProvider from './auth/AuthProvider.tsx'
import { fakeBackend } from './test/fakeBackend'

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider api={fakeBackend({}).api}>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('App routing', () => {
  it('shows the brand and the send page at /', () => {
    renderAt('/')
    expect(screen.getByText('FlashShare')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Share a file' })).toBeInTheDocument()
  })

  it('shows the receive page for a link with a code', () => {
    renderAt('/receive/K7PQ')
    expect(screen.getByRole('heading', { name: 'Receive a file' })).toBeInTheDocument()
  })

  it('switches to the receive page when the Receive file tab is clicked', async () => {
    renderAt('/')
    await userEvent.click(screen.getByRole('link', { name: 'Receive file' }))
    expect(screen.getByRole('heading', { name: 'Receive a file' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Receive file' })).toHaveAttribute('aria-current', 'page')
  })
})
