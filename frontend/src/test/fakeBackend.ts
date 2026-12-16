import { vi } from 'vitest'
import { createApiClient } from '../api/client'

type Handler = (request: Request) => Response | Promise<Response>

export function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

export function apiError(status: number, message: string) {
  return jsonResponse(status, { status, error: 'Error', message })
}

/**
 * A fake backend for tests: answers by "METHOD /path" (for example "POST /api/v1/auth/login")
 * and records every request. An unexpected request fails loudly instead of hanging.
 */
export function fakeBackend(routes: Record<string, Handler>) {
  const requests: Request[] = []
  const fetch = vi.fn(async (request: Request) => {
    requests.push(request.clone())
    const key = `${request.method} ${new URL(request.url).pathname}`
    const handler = routes[key]
    if (!handler) throw new Error(`Unexpected request: ${key}`)
    return handler(request)
  })
  return { api: createApiClient({ baseUrl: 'http://api.test', fetch }), requests }
}
