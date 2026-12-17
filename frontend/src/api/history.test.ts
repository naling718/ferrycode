import { describe, expect, it } from 'vitest'
import { apiError, fakeBackend, jsonResponse } from '../test/fakeBackend'
import { ApiRequestError } from './client'
import { downloadHistoryFile, getHistory } from './history'
import { saveToken } from './tokenStore'

const item = {
  id: 3, type: 'SHARED', fileName: 'Report.pdf', size: 2048,
  createdAt: '2026-12-16T21:40:00Z', expiresAt: '2026-12-23T21:40:00Z',
}

describe('getHistory', () => {
  it('returns the items, sending the token', async () => {
    saveToken('jwt-1', 3600)
    const { api, requests } = fakeBackend({ 'GET /api/v1/me/history': () => jsonResponse(200, [item]) })

    expect(await getHistory(api)).toEqual([item])
    expect(requests[0].headers.get('Authorization')).toBe('Bearer jwt-1')
  })

  it("throws the backend's message", async () => {
    const { api } = fakeBackend({ 'GET /api/v1/me/history': () => apiError(503, 'Try again later') })

    await expect(getHistory(api)).rejects.toEqual(new ApiRequestError(503, 'Try again later'))
  })
})

describe('downloadHistoryFile', () => {
  it("returns the file's bytes from the item's own address", async () => {
    const { api, requests } = fakeBackend({
      'GET /api/v1/me/history/3/file': () => new Response('hello', { headers: { 'Content-Type': 'application/octet-stream' } }),
    })

    const blob = await downloadHistoryFile(3, api)

    expect(await blob.text()).toBe('hello')
    expect(requests).toHaveLength(1)
  })

  it('throws a 404 when the file has been cleaned up', async () => {
    const { api } = fakeBackend({ 'GET /api/v1/me/history/3/file': () => apiError(404, 'File not found') })

    await expect(downloadHistoryFile(3, api)).rejects.toEqual(new ApiRequestError(404, 'File not found'))
  })
})
