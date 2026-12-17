import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'
import AuthProvider from './auth/AuthProvider.tsx'
import { saveSent } from './share/sentStore'
import { fakeBackend, jsonResponse } from './test/fakeBackend'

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

  it('has one headline for the whole page, on both tabs', () => {
    renderAt('/receive')
    const headline = screen.getByRole('heading', { level: 1 })
    expect(headline).toHaveTextContent('Get a file off any computer, without logging into anything')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  it('lists the three selling points', () => {
    renderAt('/')
    const points = within(screen.getByRole('region', { name: 'Why FlashShare' })).getAllByRole('listitem')
    expect(points.map((point) => within(point).getByRole('heading').textContent)).toEqual([
      'Skip the email-to-yourself',
      'Easy to receive',
      'Gone in 10 minutes',
    ])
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

describe('the last share survives a refresh (D7)', () => {
  const inTenMinutes = () => new Date(Date.now() + 10 * 60 * 1000).toISOString()

  function renderApp(routes: Parameters<typeof fakeBackend>[0] = {}) {
    const backend = fakeBackend(routes)
    return render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider api={backend.api}>
          <App api={backend.api} />
        </AuthProvider>
      </MemoryRouter>,
    )
  }

  it('shows the same ticket again after a refresh', async () => {
    const first = renderApp({
      'POST /api/v1/file/share': () => jsonResponse(201, { claimCode: 'K7PQ', expiresAt: inTenMinutes(), mode: 'UNLIMITED' }),
    })
    await userEvent.upload(screen.getByLabelText(/Click to upload/), new File(['hello'], 'notes.txt'))
    await userEvent.click(screen.getByRole('button', { name: 'Share' }))
    await screen.findByText('K7PQ')

    // A refresh: the whole app goes away and starts again; only sessionStorage is left.
    first.unmount()
    renderApp()

    expect(screen.getByText('K7PQ')).toBeInTheDocument()
    expect(screen.getByText('notes.txt')).toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveTextContent(/Expires in (10:00|9:5\d)/)
  })

  it('shows an expired ticket as expired, with its file, after a refresh', () => {
    saveSent({ share: { claimCode: 'K7PQ', expiresAt: '2026-01-01T00:00:00Z', mode: 'ONCE' }, fileName: 'notes.txt', size: 5 })

    renderApp()

    expect(screen.getByRole('heading', { name: 'This code has expired.' })).toBeInTheDocument()
    expect(screen.getByText('notes.txt')).toBeInTheDocument()
    expect(screen.queryByText('K7PQ')).not.toBeInTheDocument()
  })

  it('forgets the ticket after "Share another file"', async () => {
    saveSent({ share: { claimCode: 'K7PQ', expiresAt: inTenMinutes(), mode: 'UNLIMITED' }, fileName: 'notes.txt', size: 5 })
    const first = renderApp()

    await userEvent.click(screen.getByRole('button', { name: 'Share another file' }))
    first.unmount()
    renderApp()

    expect(screen.getByText('Click to upload or drag a file here')).toBeInTheDocument()
    expect(screen.queryByText('K7PQ')).not.toBeInTheDocument()
  })
})
