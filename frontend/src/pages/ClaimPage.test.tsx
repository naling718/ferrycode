import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApiClient } from '../api/client'
import ClaimPage from './ClaimPage'

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

const notFound = () => jsonResponse(404, { status: 404, error: 'Not Found', message: 'No share found for code K7PQ' })
const info = (mode: 'ONCE' | 'UNLIMITED' = 'ONCE') => () => jsonResponse(200, { fileName: 'notes.pdf', size: 1258291, mode })
const fileBytes = () => new Response('file contents', { status: 200, headers: { 'Content-Type': 'application/octet-stream' } })

/** A fake backend: answers GET (preview) and POST (download) separately, and records every request. */
function fakeApi(answers: { get?: () => Response; post?: () => Response }) {
  const requests: Request[] = []
  const fetch = vi.fn(async (request: Request) => {
    requests.push(request)
    const answer = request.method === 'POST' ? answers.post : answers.get
    if (!answer) throw new Error(`Unexpected ${request.method} ${request.url}`)
    return answer()
  })
  return { api: createApiClient({ baseUrl: 'http://api.test', fetch }), requests }
}

function renderAt(path: string, api: ReturnType<typeof fakeApi>['api']) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/receive" element={<ClaimPage api={api} />} />
        <Route path="/receive/:code" element={<ClaimPage api={api} />} />
      </Routes>
    </MemoryRouter>,
  )
}

const codeInput = () => screen.getByLabelText('Enter the 4-character code')

describe('ClaimPage', () => {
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

  it('looks the code up by itself when the 4th character is typed, with the focus on the file', async () => {
    const { api, requests } = fakeApi({ get: info() })
    renderAt('/receive', api)

    await userEvent.type(codeInput(), 'k7 p')
    expect(codeInput()).toHaveValue('K7P')
    expect(requests).toHaveLength(0)

    await userEvent.type(codeInput(), 'q')

    const heading = await screen.findByRole('heading', { name: 'notes.pdf' })
    expect(heading).toHaveFocus()
    expect(screen.getByText('1.2 MB')).toBeInTheDocument()
    expect(screen.getByText('One-time: this code stops working after you download.')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'PDF file' })).toBeInTheDocument()
    expect(requests.map((r) => `${r.method} ${new URL(r.url).pathname}`)).toEqual(['GET /api/v1/file/claim/K7PQ'])
  })

  it('looks up a pasted code straight away', async () => {
    const user = userEvent.setup()
    const { api } = fakeApi({ get: info() })
    renderAt('/receive', api)

    await user.click(codeInput())
    await user.paste('k7pq')

    expect(await screen.findByRole('heading', { name: 'notes.pdf' })).toBeInTheDocument()
  })

  it('shows Checking… while the code is looked up', async () => {
    let finish: (response: Response) => void = () => {}
    const fetch = vi.fn(() => new Promise<Response>((resolve) => (finish = resolve)))
    renderAt('/receive', createApiClient({ baseUrl: 'http://api.test', fetch }))

    await userEvent.type(codeInput(), 'K7PQ')

    expect(screen.getByRole('status')).toHaveTextContent('Checking…')
    finish(info()())
    expect(await screen.findByRole('heading', { name: 'notes.pdf' })).toBeInTheDocument()
  })

  it('puts the cursor in the code field when the tab opens', () => {
    renderAt('/receive', fakeApi({}).api)
    expect(codeInput()).toHaveFocus()
  })

  it('does not put the cursor in the field when opened from a link', () => {
    // The lookup never answers, so the code field stays on screen while "Checking…" shows.
    const fetch = vi.fn(() => new Promise<Response>(() => {}))
    renderAt('/receive/K7PQ', createApiClient({ baseUrl: 'http://api.test', fetch }))

    expect(codeInput()).toHaveValue('K7PQ')
    expect(codeInput()).not.toHaveFocus()
  })

  it('fills in the code from a link and shows the preview without downloading', async () => {
    const { api, requests } = fakeApi({ get: info() })
    renderAt('/receive/k7pq', api)

    expect(await screen.findByRole('heading', { name: 'notes.pdf' })).toBeInTheDocument()
    // Only the preview: a POST would use up a One-time code.
    expect(requests.map((r) => r.method)).toEqual(['GET'])
    expect(savedAs).toEqual([])
  })

  it('downloads the file with its original name, and says a One-time code is now used', async () => {
    const { api, requests } = fakeApi({ get: info('ONCE'), post: fileBytes })
    renderAt('/receive/K7PQ', api)

    await userEvent.click(await screen.findByRole('button', { name: 'Download' }))

    expect(await screen.findByText('Downloaded notes.pdf.')).toBeInTheDocument()
    expect(screen.getByText('This code has now been used.')).toBeInTheDocument()
    expect(savedAs).toEqual(['notes.pdf'])
    expect(requests.map((r) => r.method)).toEqual(['GET', 'POST'])
    expect(screen.queryByRole('button', { name: /Download/ })).not.toBeInTheDocument()
  })

  it('keeps Download available for an Unlimited code', async () => {
    renderAt('/receive/K7PQ', fakeApi({ get: info('UNLIMITED'), post: fileBytes }).api)

    await screen.findByRole('heading', { name: 'notes.pdf' })
    // Unlimited is the normal case: no note about it.
    expect(screen.queryByText(/Unlimited/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Download' }))

    expect(await screen.findByText('Downloaded notes.pdf.')).toBeInTheDocument()
    expect(screen.queryByText('This code has now been used.')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download again' })).toBeEnabled()
  })

  it('shows Downloading… while the file downloads', async () => {
    let finish: (response: Response) => void = () => {}
    const fetch = vi.fn((request: Request) =>
      request.method === 'GET' ? Promise.resolve(info()()) : new Promise<Response>((resolve) => (finish = resolve)),
    )
    renderAt('/receive/K7PQ', createApiClient({ baseUrl: 'http://api.test', fetch }))

    await userEvent.click(await screen.findByRole('button', { name: 'Download' }))

    expect(screen.getByRole('button', { name: 'Downloading…' })).toBeDisabled()
    finish(fileBytes())
    expect(await screen.findByText('Downloaded notes.pdf.')).toBeInTheDocument()
  })

  it('explains a 404 and lets the user fix the code without looking the same code up twice', async () => {
    let lookups = 0
    const { api, requests } = fakeApi({ get: () => (++lookups === 1 ? notFound() : info()()) })
    renderAt('/receive', api)

    await userEvent.type(codeInput(), 'K7PQ')

    expect(await screen.findByRole('alert')).toHaveTextContent('No share found for code K7PQ')
    expect(screen.getByText(/may be wrong, expired, or already used/)).toBeInTheDocument()
    expect(codeInput()).toHaveValue('K7PQ')
    // The focus stayed in the field, so the user can fix the last character straight away.
    expect(codeInput()).toHaveFocus()

    await userEvent.keyboard('{Backspace}')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await userEvent.keyboard('Q')
    expect(requests).toHaveLength(1)

    await userEvent.keyboard('{Backspace}R')
    expect(await screen.findByRole('heading', { name: 'notes.pdf' })).toBeInTheDocument()
    expect(requests).toHaveLength(2)
  })

  it('shows Not found when a One-time code is used by someone else before the download', async () => {
    renderAt('/receive/K7PQ', fakeApi({ get: info('ONCE'), post: notFound }).api)

    await userEvent.click(await screen.findByRole('button', { name: 'Download' }))

    expect(await screen.findByText(/may be wrong, expired, or already used/)).toBeInTheDocument()
    expect(savedAs).toEqual([])
  })

  it('offers Try again when the server is busy', async () => {
    let lookups = 0
    const busy = () => jsonResponse(429, { status: 429, error: 'Too Many Requests', message: 'Too many requests' })
    renderAt('/receive', fakeApi({ get: () => (++lookups === 1 ? busy() : info()()) }).api)

    await userEvent.type(codeInput(), 'K7PQ')

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many requests')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'notes.pdf' })).toBeInTheDocument()
  })

  it('goes back to an empty code field after Receive another file', async () => {
    renderAt('/receive/K7PQ', fakeApi({ get: info('ONCE'), post: fileBytes }).api)
    await userEvent.click(await screen.findByRole('button', { name: 'Download' }))

    await userEvent.click(await screen.findByRole('button', { name: 'Receive another file' }))

    expect(codeInput()).toHaveValue('')
    expect(codeInput()).toHaveFocus()
  })
})
