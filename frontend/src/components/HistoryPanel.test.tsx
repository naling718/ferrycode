import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { saveToken } from '../api/tokenStore'
import AuthProvider from '../auth/AuthProvider'
import { apiError, fakeBackend, jsonResponse } from '../test/fakeBackend'
import { formatDateTime } from '../utils/format'
import HistoryPanel from './HistoryPanel'

type Routes = Parameters<typeof fakeBackend>[0]

const me = () => jsonResponse(200, { id: 7, email: 'ana@example.com' })
const report = { id: 3, type: 'SHARED', fileName: 'Report.pdf', size: 1258291, createdAt: '2026-12-16T21:40:00Z', expiresAt: '2026-12-23T21:40:00Z' }
const photo = { id: 2, type: 'CLAIMED', fileName: 'holiday.jpg', size: 2048, createdAt: '2026-12-15T09:05:00Z', expiresAt: '2026-12-22T09:05:00Z' }
const history = (...items: unknown[]) => () => jsonResponse(200, items)

/** The History area on its own, logged in unless a test removes the token. */
function renderPanel(routes: Routes, { loggedIn = true } = {}) {
  if (loggedIn) saveToken('jwt-ana', 3600)
  const backend = fakeBackend({ 'GET /api/v1/me': me, ...routes })
  render(
    <AuthProvider api={backend.api}>
      <HistoryPanel refreshKey={0} api={backend.api} />
    </AuthProvider>,
  )
  return backend
}

/** The whole app, logged in, for the tests where a send or a receive must show up in History. */
function renderApp(routes: Routes, path = '/') {
  saveToken('jwt-ana', 3600)
  const backend = fakeBackend({ 'GET /api/v1/me': me, ...routes })
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider api={backend.api}>
        <App api={backend.api} />
      </AuthProvider>
    </MemoryRouter>,
  )
  return backend
}

const historyArea = () => screen.getByRole('region', { name: 'History' })

describe('HistoryPanel', () => {
  // Downloads are saved through an object URL and a link click; jsdom has neither, so the tests supply them.
  let savedAs: string[]
  beforeEach(() => {
    savedAs = []
    URL.createObjectURL = vi.fn(() => 'blob:file')
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      savedAs.push(this.download)
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('says files are kept for 7 days, beside the title', async () => {
    renderPanel({ 'GET /api/v1/me/history': history() })

    expect(await screen.findByRole('heading', { name: 'History' })).toBeInTheDocument()
    expect(screen.getByText('· Files are kept for 7 days')).toBeInTheDocument()
  })

  it('offers only a log-in link when logged out: no title, no list, no request', async () => {
    const { requests } = renderPanel({}, { loggedIn: false })

    expect(await screen.findByRole('button', { name: 'Log in to save your history.' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'History' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Files are kept for 7 days/)).not.toBeInTheDocument()
    expect(requests).toHaveLength(0)
  })

  it('shows loading, then the empty state', async () => {
    renderPanel({ 'GET /api/v1/me/history': history() })

    expect(await screen.findByText('Loading your history…')).toHaveAttribute('role', 'status')
    expect(
      await screen.findByText('Nothing here yet. Files you share or receive while logged in will appear here.'),
    ).toBeInTheDocument()
  })

  it('shows each file with its type, name, size and date, newest first', async () => {
    renderPanel({ 'GET /api/v1/me/history': history(report, photo) })

    const rows = await within(await screen.findByRole('region', { name: 'History' })).findAllByRole('listitem')
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText('Report.pdf')).toBeInTheDocument()
    expect(within(rows[0]).getByRole('img', { name: 'PDF file' })).toBeInTheDocument()
    expect(rows[0]).toHaveTextContent(`Shared · 1.2 MB · ${formatDateTime(report.createdAt)}`)
    expect(rows[1]).toHaveTextContent(`Received · 2 KB · ${formatDateTime(photo.createdAt)}`)
    expect(rows[0]).not.toHaveTextContent(/more days/)
  })

  it('shows Download as an icon with a tooltip', async () => {
    renderPanel({ 'GET /api/v1/me/history': history(report) })

    const button = await screen.findByRole('button', { name: 'Download Report.pdf' })
    expect(button).toHaveAttribute('title', 'Download')
    expect(button).toHaveTextContent('')
  })

  it('downloads a file with its original name, sending the token', async () => {
    const { requests } = renderPanel({
      'GET /api/v1/me/history': history(report),
      'GET /api/v1/me/history/3/file': () => new Response('pdf bytes'),
    })

    await userEvent.click(await screen.findByRole('button', { name: 'Download Report.pdf' }))

    await vi.waitFor(() => expect(savedAs).toEqual(['Report.pdf']))
    const download = requests.find((r) => r.url.endsWith('/me/history/3/file'))
    expect(download?.headers.get('Authorization')).toBe('Bearer jwt-ana')
  })

  it('shows Downloading… only on the clicked row', async () => {
    let finish: (response: Response) => void = () => {}
    renderPanel({
      'GET /api/v1/me/history': history(report, photo),
      'GET /api/v1/me/history/3/file': () => new Promise<Response>((resolve) => { finish = resolve }),
    })

    await userEvent.click(await screen.findByRole('button', { name: 'Download Report.pdf' }))

    expect(screen.getByRole('button', { name: 'Downloading Report.pdf' })).toHaveAttribute('title', 'Downloading…')
    expect(screen.getByRole('button', { name: 'Download holiday.jpg' })).toHaveAttribute('title', 'Download')

    finish(new Response('pdf bytes'))
    expect(await screen.findByRole('button', { name: 'Download Report.pdf' })).toBeEnabled()
  })

  it('shows a failed load with Retry, and Retry loads again', async () => {
    let calls = 0
    renderPanel({
      'GET /api/v1/me/history': () => (++calls === 1 ? apiError(503, 'History is unavailable right now') : jsonResponse(200, [report])),
    })

    expect(await screen.findByRole('alert')).toHaveTextContent('History is unavailable right now')
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByRole('button', { name: 'Download Report.pdf' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows only the message, without the removed-file explanation, when a download fails for another reason', async () => {
    renderPanel({
      'GET /api/v1/me/history': history(report),
      'GET /api/v1/me/history/3/file': () => apiError(503, 'Try again later'),
    })

    await userEvent.click(await screen.findByRole('button', { name: 'Download Report.pdf' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Try again later')
    expect(screen.queryByText(/may have expired/)).not.toBeInTheDocument()
  })

  it('reloads the list when a file was cleaned up after it loaded (404)', async () => {
    let calls = 0
    renderPanel({
      'GET /api/v1/me/history': () => jsonResponse(200, ++calls === 1 ? [report, photo] : [photo]),
      'GET /api/v1/me/history/3/file': () => apiError(404, 'File not found'),
    })

    await userEvent.click(await screen.findByRole('button', { name: 'Download Report.pdf' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('File not found')
    expect(screen.getByText('The file may have expired and been removed. Your history has been updated.')).toBeInTheDocument()
    await vi.waitFor(() => expect(screen.queryByText('Report.pdf')).not.toBeInTheDocument())
    expect(screen.getByText('holiday.jpg')).toBeInTheDocument()
  })

  it('shows a file sent while logged in without a page refresh', async () => {
    let sent = false
    renderApp({
      'GET /api/v1/me/history': () => jsonResponse(200, sent ? [report] : []),
      'POST /api/v1/file/share': () => {
        sent = true
        return jsonResponse(201, { claimCode: 'K7PQ', mode: 'UNLIMITED', expiresAt: new Date(Date.now() + 600_000).toISOString() })
      },
    })
    await screen.findByText(/Nothing here yet/)

    await userEvent.upload(screen.getByLabelText(/Click to upload/), new File(['%PDF'], 'Report.pdf'))
    await userEvent.click(screen.getByRole('button', { name: 'Share' }))

    expect(await within(historyArea()).findByText('Report.pdf')).toBeInTheDocument()
  })

  it('shows a file received while logged in without a page refresh', async () => {
    let received = false
    renderApp(
      {
        'GET /api/v1/me/history': () => jsonResponse(200, received ? [photo] : []),
        'GET /api/v1/file/claim/K7PQ': () => jsonResponse(200, { fileName: 'holiday.jpg', size: 2048, mode: 'UNLIMITED' }),
        'POST /api/v1/file/claim/K7PQ': () => {
          received = true
          return new Response('jpg bytes')
        },
      },
      '/receive/K7PQ',
    )
    await screen.findByText(/Nothing here yet/)

    await userEvent.click(await screen.findByRole('button', { name: 'Download' }))

    expect(await within(historyArea()).findByText('holiday.jpg')).toBeInTheDocument()
  })
})
