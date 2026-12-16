import { describe, expect, it, vi } from 'vitest'
import { getMe, logIn, register } from './auth'
import { ApiRequestError, createApiClient } from './client'
import { getLastClearReason, getToken, saveToken } from './tokenStore'

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function clientReturning(response: () => Response) {
  const requests: Request[] = []
  const fetch = vi.fn(async (request: Request) => {
    requests.push(request)
    return response()
  })
  return { api: createApiClient({ baseUrl: 'http://api.test', fetch }), requests }
}

describe('logIn', () => {
  it('sends the email and password and returns the token', async () => {
    const { api, requests } = clientReturning(() => jsonResponse(200, { accessToken: 'jwt', expiresIn: 3600, tokenType: 'Bearer' }))

    const result = await logIn('ana@example.com', 'secret123', api)

    expect(result.accessToken).toBe('jwt')
    expect(requests[0].method).toBe('POST')
    expect(new URL(requests[0].url).pathname).toBe('/api/v1/auth/login')
    expect(await requests[0].json()).toEqual({ email: 'ana@example.com', password: 'secret123' })
  })

  it("throws the backend's message for wrong credentials", async () => {
    const { api } = clientReturning(() => jsonResponse(401, { status: 401, error: 'Unauthorized', message: 'Invalid email or password' }))

    await expect(logIn('ana@example.com', 'wrong-pass', api)).rejects.toEqual(new ApiRequestError(401, 'Invalid email or password'))
  })
})

describe('register', () => {
  it('creates the account and returns the user', async () => {
    const { api, requests } = clientReturning(() => jsonResponse(201, { id: 7, email: 'ana@example.com' }))

    expect(await register('ana@example.com', 'secret123', api)).toEqual({ id: 7, email: 'ana@example.com' })
    expect(new URL(requests[0].url).pathname).toBe('/api/v1/auth/register')
  })
})

describe('the token on every request', () => {
  it('is added when logged in', async () => {
    saveToken('jwt-1', 3600)
    const { api, requests } = clientReturning(() => jsonResponse(200, { id: 7, email: 'ana@example.com' }))

    await getMe(api)

    expect(requests[0].headers.get('Authorization')).toBe('Bearer jwt-1')
  })

  it('is not added when logged out', async () => {
    const { api, requests } = clientReturning(() => jsonResponse(401, { status: 401, error: 'Unauthorized', message: 'Login required' }))

    await expect(getMe(api)).rejects.toMatchObject({ status: 401 })

    expect(requests[0].headers.has('Authorization')).toBe(false)
  })

  it('is forgotten when the backend answers 401: the session has ended', async () => {
    saveToken('jwt-old', 3600)
    const { api } = clientReturning(() => jsonResponse(401, { status: 401, error: 'Unauthorized', message: 'Login required' }))

    await expect(getMe(api)).rejects.toMatchObject({ status: 401 })

    expect(getToken()).toBeNull()
    expect(getLastClearReason()).toBe('expired')
  })
})
