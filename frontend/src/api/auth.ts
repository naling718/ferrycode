import { api as defaultApi, unwrap, type ApiClient, type Schemas } from './client'

export type User = Schemas['UserResponse']

/** Checks the email and password. Returns the token; storing it is the caller's job. */
export function logIn(email: string, password: string, api: ApiClient = defaultApi) {
  return unwrap(() => api.POST('/api/v1/auth/login', { body: { email, password } }))
}

/** Creates an account. Returns the new user, not a token: log in afterwards (D4). */
export function register(email: string, password: string, api: ApiClient = defaultApi) {
  return unwrap(() => api.POST('/api/v1/auth/register', { body: { email, password } }))
}

/** The logged-in user. Needs a token (the client adds it). */
export function getMe(api: ApiClient = defaultApi) {
  return unwrap(() => api.GET('/api/v1/me'))
}
