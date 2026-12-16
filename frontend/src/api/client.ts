import createClient, { type ClientOptions, type Middleware } from 'openapi-fetch'
import type { components, paths } from './schema'
import { clearToken, getToken } from './tokenStore'

// Types generated from the backend's OpenAPI spec (npm run gen:api). Never write these by hand.
export type Schemas = components['schemas']

/**
 * Runs around every request, so no screen has to think about logging in:
 * - adds the token when there is one, so sends and receives are saved to History;
 * - a 401 on a request that carried a token means the session ended: forget the token
 *   (the page then asks the user to log in again).
 */
const authMiddleware: Middleware = {
  onRequest({ request }) {
    const token = getToken()
    if (token) request.headers.set('Authorization', `Bearer ${token}`)
    return request
  },
  onResponse({ request, response }) {
    if (response.status === 401 && request.headers.has('Authorization')) clearToken('expired')
    return response
  },
}

export function createApiClient(options: ClientOptions = {}) {
  // Empty base URL in development: Vite's proxy forwards /api to the backend (see vite.config.ts).
  // In production, VITE_API_BASE_URL points at the deployed backend.
  const client = createClient<paths>({ baseUrl: import.meta.env.VITE_API_BASE_URL ?? '', ...options })
  client.use(authMiddleware)
  return client
}

export type ApiClient = ReturnType<typeof createApiClient>

export const api = createApiClient()

/** Any failed request, with a message that can be shown to the user. status 0 = the server was not reached. */
export class ApiRequestError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
  }
}

/**
 * Runs a request and gives back its data, or throws an ApiRequestError.
 * The backend sends every error as an ApiError, so its message is used when present.
 */
export async function unwrap<T>(
  request: () => Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  let result
  try {
    result = await request()
  } catch {
    throw new ApiRequestError(0, "Can't reach the server. Check your connection and try again.")
  }
  const { data, error, response } = result
  if (response.ok && data !== undefined) {
    return data
  }
  const message = isApiError(error) ? error.message : `Request failed with status ${response.status}`
  throw new ApiRequestError(response.status, message)
}

function isApiError(value: unknown): value is Schemas['ApiError'] {
  return typeof value === 'object' && value !== null && 'message' in value && typeof value.message === 'string'
}
