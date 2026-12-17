import { api as defaultApi, unwrap, type ApiClient, type Schemas } from './client'

export type HistoryItem = Schemas['HistoryItemResponse']

/** The logged-in user's sent and received files from the last 7 days, newest first. Needs a login (the middleware adds the token). */
export function getHistory(api: ApiClient = defaultApi) {
  return unwrap(() => api.GET('/api/v1/me/history'))
}

/** Downloads a file from the history. Unlike a claim, this never uses a code up. */
export function downloadHistoryFile(id: number, api: ApiClient = defaultApi) {
  return unwrap(() => api.GET('/api/v1/me/history/{id}/file', { params: { path: { id } }, parseAs: 'blob' }))
}
