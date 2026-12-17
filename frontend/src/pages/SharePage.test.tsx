/// <reference types="node" />
// ^ Node's types, only for the node:buffer import below. @types/node is already installed.
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { File as NodeFile } from 'node:buffer'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApiClient, type ApiClient } from '../api/client'
import type { ShareResult } from '../api/files'
import type { SentFile } from '../share/sentStore'
import SharePage from './SharePage'

const notes = new File(['hello'], 'notes.txt', { type: 'text/plain' })

// For tests that read the request body. In jsdom, File is jsdom's class but Request and FormData
// are Node's, and Node cannot read a jsdom File, so the body never finishes. Node's own File works.
// Only tests have this mix: in a browser all three come from the same place.
const readableNotes = new NodeFile(['hello'], 'notes.txt', { type: 'text/plain' }) as File

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** A fake backend: records each request and answers with the given response. */
function fakeApi(response: () => Response) {
  const requests: Request[] = []
  const fetch = vi.fn(async (request: Request) => {
    requests.push(request)
    return response()
  })
  return { api: createApiClient({ baseUrl: 'http://api.test', fetch }), requests }
}

function shared(mode: ShareResult['mode'] = 'UNLIMITED') {
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString()
  return () => jsonResponse(201, { claimCode: 'K7PQ', expiresAt, mode })
}

/** SharePage with the result state App normally keeps for it. */
function renderSharePage(api: ApiClient) {
  function Harness() {
    const [result, setResult] = useState<SentFile | null>(null)
    return <SharePage api={api} result={result} onResult={setResult} />
  }
  render(<Harness />)
}

const fileInput = () => screen.getByLabelText(/Click to upload/)
const sendButton = () => screen.getByRole('button', { name: 'Share' })

describe('SharePage', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps Send disabled until a file is chosen', async () => {
    renderSharePage(fakeApi(shared()).api)
    expect(sendButton()).toBeDisabled()

    await userEvent.upload(fileInput(), notes)

    expect(sendButton()).toBeEnabled()
  })

  it('replaces the drop area with the chosen file and moves the focus to Send', async () => {
    renderSharePage(fakeApi(shared()).api)

    await userEvent.upload(fileInput(), notes)

    expect(screen.queryByText(/Click to upload/)).not.toBeInTheDocument()
    expect(screen.getByText('notes.txt')).toBeInTheDocument()
    expect(screen.getByText('5 B')).toBeInTheDocument()
    expect(sendButton()).toHaveFocus()
  })

  it('brings the drop area back when the file is removed', async () => {
    renderSharePage(fakeApi(shared()).api)
    await userEvent.upload(fileInput(), notes)

    await userEvent.click(screen.getByRole('button', { name: 'Remove' }))

    expect(screen.queryByText('notes.txt')).not.toBeInTheDocument()
    expect(fileInput()).toHaveFocus()
    expect(sendButton()).toBeDisabled()
  })

  it('rejects files over 50 MB and empty files without sending a request', async () => {
    const { api, requests } = fakeApi(shared())
    renderSharePage(api)
    // A real 50 MB file would slow the test down, so only its size is faked.
    const big = new File(['x'], 'big.iso')
    Object.defineProperty(big, 'size', { value: 50 * 1024 * 1024 + 1 })

    await userEvent.upload(fileInput(), big)
    expect(screen.getByRole('alert')).toHaveTextContent('File must be at most 50 MB')
    expect(sendButton()).toBeDisabled()

    await userEvent.upload(fileInput(), new File([], 'empty.txt'))
    expect(screen.getByRole('alert')).toHaveTextContent('File must not be empty')
    expect(sendButton()).toBeDisabled()
    expect(requests).toHaveLength(0)
  })

  it('selects a dropped file, like choosing one', () => {
    renderSharePage(fakeApi(shared()).api)

    fireEvent.drop(screen.getByText(/Click to upload/), { dataTransfer: { files: [notes] } })

    expect(screen.getByText('notes.txt')).toBeInTheDocument()
    expect(sendButton()).toBeEnabled()
  })

  it('refuses several dropped files', () => {
    renderSharePage(fakeApi(shared()).api)

    fireEvent.drop(screen.getByText(/Click to upload/), { dataTransfer: { files: [notes, notes] } })

    expect(screen.getByRole('alert')).toHaveTextContent('Drop one file at a time')
    expect(sendButton()).toBeDisabled()
  })

  it('sends Unlimited unless "Expires after one use" is ticked', async () => {
    const { api, requests } = fakeApi(shared('ONCE'))
    renderSharePage(api)
    const checkbox = screen.getByRole('checkbox', { name: 'Expires after one use' })
    expect(checkbox).not.toBeChecked()

    await userEvent.click(checkbox)
    expect(checkbox).toBeChecked()
    await userEvent.upload(fileInput(), readableNotes)
    await userEvent.click(sendButton())

    // The multipart format itself (file name, fields) is tested in api/files.test.ts.
    expect((await requests[0].formData()).get('mode')).toBe('ONCE')
  })

  it('sends Unlimited by default', async () => {
    const { api, requests } = fakeApi(shared())
    renderSharePage(api)

    await userEvent.upload(fileInput(), readableNotes)
    await userEvent.click(sendButton())

    expect((await requests[0].formData()).get('mode')).toBe('UNLIMITED')
  })

  it('prints a ticket with the code, file, link, QR code and countdown, with the focus on it', async () => {
    renderSharePage(fakeApi(shared()).api)

    await userEvent.upload(fileInput(), notes)
    await userEvent.click(sendButton())

    const heading = await screen.findByRole('heading', { name: 'Your code' })
    expect(heading).toHaveFocus()
    expect(screen.getByText('K7PQ')).toBeInTheDocument()
    expect(screen.getByText('notes.txt')).toBeInTheDocument()
    expect(screen.getByText('5 B')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Document' })).toBeInTheDocument()
    // No labels, and no mark for Unlimited, the default.
    expect(screen.queryByText('Can be received')).not.toBeInTheDocument()
    expect(screen.queryByText('One-time')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: `${window.location.host}/receive/K7PQ` })).toHaveAttribute('href', `${window.location.origin}/receive/K7PQ`)
    expect(screen.getByTitle('QR code for the receive link')).toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveTextContent(/Expires in (10:00|9:59)/)
  })

  it('shows an image preview for a chosen image, and a type icon for other files', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:preview')
    URL.revokeObjectURL = vi.fn()
    renderSharePage(fakeApi(shared()).api)

    await userEvent.upload(fileInput(), new File(['x'], 'cat.png', { type: 'image/png' }))
    expect(screen.getByRole('img', { name: 'Preview of cat.png' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
    await userEvent.upload(fileInput(), new File(['x'], 'essay.pdf', { type: 'application/pdf' }))
    expect(screen.getByRole('img', { name: 'PDF file' })).toBeInTheDocument()
  })

  it('marks a One-time code on the ticket, so the sender knows only one person can receive it', async () => {
    renderSharePage(fakeApi(shared('ONCE')).api)

    await userEvent.upload(fileInput(), notes)
    await userEvent.click(screen.getByRole('checkbox', { name: 'Expires after one use' }))
    await userEvent.click(sendButton())

    expect(await screen.findByText('One-time')).toBeInTheDocument()
  })

  it('copies the link from the bar under the code', async () => {
    const user = userEvent.setup()
    renderSharePage(fakeApi(shared()).api)

    await user.upload(fileInput(), notes)
    await user.click(sendButton())
    await user.click(await screen.findByRole('button', { name: 'Copy link' }))

    expect(await navigator.clipboard.readText()).toBe(`${window.location.origin}/receive/K7PQ`)
  })

  it('copies the code and says Copied', async () => {
    const user = userEvent.setup()
    renderSharePage(fakeApi(shared()).api)

    await user.upload(fileInput(), notes)
    await user.click(sendButton())
    await user.click(await screen.findByRole('button', { name: 'Copy code' }))

    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toBe('K7PQ')
  })

  it('when the countdown reaches 0, hides the code, link and QR code but keeps the file stub', async () => {
    // shouldAdvanceTime keeps a slow real clock running too, so user-event and promises still work.
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderSharePage(fakeApi(shared('ONCE')).api)

    await user.upload(fileInput(), notes)
    await user.click(screen.getByRole('checkbox', { name: 'Expires after one use' }))
    await user.click(sendButton())
    await screen.findByRole('heading', { name: 'Your code' })

    act(() => vi.advanceTimersByTime(10 * 60 * 1000))

    const heading = screen.getByRole('heading', { name: 'This code has expired.' })
    await vi.waitFor(() => expect(heading).toHaveFocus())
    expect(screen.queryByText('K7PQ')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Copy code' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByTitle('QR code for the receive link')).not.toBeInTheDocument()
    // The stub says which file the expired code was for.
    expect(screen.getByText('notes.txt')).toBeInTheDocument()
    expect(screen.getByText('5 B')).toBeInTheDocument()
    expect(screen.getByText('One-time')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Share another file' }))
    expect(sendButton()).toBeDisabled()
  })

  it("shows the backend's message and keeps the chosen file", async () => {
    const error = { status: 503, error: 'Service Unavailable', message: 'Storage is temporarily unavailable' }
    renderSharePage(fakeApi(() => jsonResponse(503, error)).api)

    await userEvent.upload(fileInput(), notes)
    await userEvent.click(sendButton())

    expect(await screen.findByRole('alert')).toHaveTextContent('Storage is temporarily unavailable')
    expect(screen.getByText('notes.txt')).toBeInTheDocument()
    expect(sendButton()).toBeEnabled()
  })

  it('shows the daily upload limit message, which says when to try again', async () => {
    const message = "You've reached your daily upload limit (500 MB). Try again in about 3 hours, or log in for a higher limit."
    renderSharePage(fakeApi(() => jsonResponse(429, { status: 429, error: 'Too Many Requests', message })).api)

    await userEvent.upload(fileInput(), notes)
    await userEvent.click(sendButton())

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByText('notes.txt')).toBeInTheDocument()
  })

  it('shows Sharing… and disables the button while the upload runs', async () => {
    let finish: (response: Response) => void = () => {}
    const fetch = vi.fn(() => new Promise<Response>((resolve) => (finish = resolve)))
    renderSharePage(createApiClient({ baseUrl: 'http://api.test', fetch }))

    await userEvent.upload(fileInput(), notes)
    await userEvent.click(sendButton())

    expect(screen.getByRole('button', { name: 'Sharing…' })).toBeDisabled()
    await act(async () => finish(shared()()))
    expect(await screen.findByRole('heading', { name: 'Your code' })).toBeInTheDocument()
  })
})
