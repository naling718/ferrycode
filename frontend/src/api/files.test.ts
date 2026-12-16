// @vitest-environment node
// Node's own fetch, Request, FormData and File, so requests are built exactly as a browser would.
import { describe, expect, it, vi } from 'vitest'
import { ApiRequestError, createApiClient } from './client'
import { claimFile, getClaimInfo, shareFile } from './files'

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function clientReturning(response: Response) {
  const fetch = vi.fn(async (_request: Request) => response)
  return { api: createApiClient({ baseUrl: 'http://api.test', fetch }), fetch }
}

describe('getClaimInfo', () => {
  it('returns the file details for a valid code', async () => {
    const { api, fetch } = clientReturning(jsonResponse(200, { fileName: 'notes.pdf', size: 1024, mode: 'ONCE' }))

    const info = await getClaimInfo('K7PQ', api)

    expect(info).toEqual({ fileName: 'notes.pdf', size: 1024, mode: 'ONCE' })
    const request = fetch.mock.calls[0][0]
    expect(request.method).toBe('GET')
    expect(request.url).toBe('http://api.test/api/v1/file/claim/K7PQ')
  })

  it("throws the backend's message when the code does not exist", async () => {
    const { api } = clientReturning(jsonResponse(404, { status: 404, error: 'Not Found', message: 'Claim code not found: ZZZZ' }))

    await expect(getClaimInfo('ZZZZ', api)).rejects.toEqual(new ApiRequestError(404, 'Claim code not found: ZZZZ'))
  })

  it('throws a status 0 error when the server cannot be reached', async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    const api = createApiClient({ baseUrl: 'http://api.test', fetch })

    await expect(getClaimInfo('K7PQ', api)).rejects.toMatchObject({ status: 0 })
  })
})

describe('shareFile', () => {
  it('sends the file and mode as multipart form data', async () => {
    const { api, fetch } = clientReturning(
      jsonResponse(201, { claimCode: 'K7PQ', mode: 'UNLIMITED', expiresAt: '2026-12-16T12:10:00Z' }),
    )
    const file = new File(['hello'], 'a.txt', { type: 'text/plain' })

    const result = await shareFile(file, 'UNLIMITED', api)

    expect(result.claimCode).toBe('K7PQ')
    const request = fetch.mock.calls[0][0]
    expect(request.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/)
    const form = await request.formData()
    expect(form.get('mode')).toBe('UNLIMITED')
    expect((form.get('file') as File).name).toBe('a.txt')
  })
})

describe('claimFile', () => {
  it('downloads the file with a POST and returns its bytes', async () => {
    const { api, fetch } = clientReturning(
      new Response('file contents', { status: 200, headers: { 'Content-Type': 'application/octet-stream' } }),
    )

    const blob = await claimFile('K7PQ', api)

    expect(await blob.text()).toBe('file contents')
    const request = fetch.mock.calls[0][0]
    expect(request.method).toBe('POST')
    expect(request.url).toBe('http://api.test/api/v1/file/claim/K7PQ')
  })

  it("throws the backend's message when the code is no longer valid", async () => {
    const { api } = clientReturning(jsonResponse(404, { status: 404, error: 'Not Found', message: 'No share found for code K7PQ' }))

    await expect(claimFile('K7PQ', api)).rejects.toEqual(new ApiRequestError(404, 'No share found for code K7PQ'))
  })
})
