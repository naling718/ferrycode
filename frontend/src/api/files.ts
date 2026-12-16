import { api as defaultApi, unwrap, type ApiClient, type Schemas } from './client'

export type ClaimMode = Schemas['ShareResponse']['mode']
export type ShareResult = Schemas['ShareResponse']
export type ClaimInfo = Schemas['ClaimInfoResponse']

/** Looks at a share without using it up: name, size and mode. */
export function getClaimInfo(code: string, api: ApiClient = defaultApi) {
  return unwrap(() => api.GET('/api/v1/file/claim/{code}', { params: { path: { code } } }))
}

/** Uploads a file and returns its claim code. */
export function shareFile(file: File, mode: ClaimMode, api: ApiClient = defaultApi) {
  return unwrap(() =>
    api.POST('/api/v1/file/share', {
      // OpenAPI writes a binary file as type "string", so the generated type is { file: string }.
      // The real body is FormData, built below; the cast only satisfies that generated type.
      body: { file: file as unknown as string, mode },
      bodySerializer(body) {
        const form = new FormData()
        form.append('file', body.file as unknown as File)
        form.append('mode', body.mode ?? 'ONCE')
        return form
      },
    }),
  )
}

/**
 * Downloads a shared file. For a One-time code this uses the code up, so only call it when the user
 * presses Download, never on page load.
 */
export function claimFile(code: string, api: ApiClient = defaultApi) {
  // parseAs 'blob': the success body is the file's bytes. Errors are still read as ApiError JSON.
  return unwrap(() => api.POST('/api/v1/file/claim/{code}', { params: { path: { code } }, parseAs: 'blob' }))
}
