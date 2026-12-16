import { useEffect, useState } from 'react'
import { api as defaultApi, ApiRequestError, type ApiClient } from '../api/client'
import { downloadHistoryFile, getHistory, type HistoryItem } from '../api/history'
import { useAuth } from '../auth/AuthContext'
import { saveFile } from '../utils/download'
import { formatBytes, formatDateTime } from '../utils/format'
import ErrorMessage from './ErrorMessage'
import FileIcon from './FileIcon'

type Props = {
  /** Goes up by one after every send or receive, so the list reloads and shows the new file straight away. */
  refreshKey: number
  api?: ApiClient
}

/** The bottom of the page, under both tabs: the login prompt, or the logged-in user's last 7 days of files. */
export default function HistoryPanel({ refreshKey, api = defaultApi }: Props) {
  const { user, checking, openAuthDialog } = useAuth()
  if (checking) return null

  return (
    <section aria-labelledby="history-heading" className="mt-10">
      <div className="mb-3 flex items-baseline gap-2">
        <h2 id="history-heading" className="text-sm font-semibold text-muted">History</h2>
        <p className="text-xs text-muted">· Files are kept for 7 days</p>
      </div>
      {user ? (
        // key: a different user gets a fresh list, never a glimpse of the previous user's files.
        <HistoryList key={user.id} refreshKey={refreshKey} api={api} />
      ) : (
        <button
          type="button"
          onClick={openAuthDialog}
          className="w-full rounded-2xl border-[1.5px] border-dashed border-line-strong px-5 py-4 text-sm font-semibold text-signal hover:bg-paper"
        >
          Log in to save your file history
        </button>
      )}
    </section>
  )
}

type Load =
  | { status: 'loading' }
  | { status: 'failed'; message: string }
  | { status: 'loaded'; items: HistoryItem[] }

function messageOf(e: unknown) {
  return e instanceof ApiRequestError ? e.message : 'Something went wrong. Please try again.'
}

function HistoryList({ refreshKey, api }: { refreshKey: number; api: ApiClient }) {
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  // Bumped by Retry and after a 404, to load the list again.
  const [reloads, setReloads] = useState(0)
  const [downloadingId, setDownloadingId] = useState<number | null>(null)
  // gone: the file was removed after the list loaded (404), which gets the same explanation as a wrong code on Receive.
  const [downloadError, setDownloadError] = useState<{ message: string; gone: boolean } | null>(null)

  useEffect(() => {
    // ignore: if a newer load starts (or the list goes away) before this one answers, its answer is dropped,
    // so an old, slow response can never overwrite a newer list.
    let ignore = false
    getHistory(api).then(
      (items) => { if (!ignore) setLoad({ status: 'loaded', items }) },
      (e: unknown) => { if (!ignore) setLoad({ status: 'failed', message: messageOf(e) }) },
    )
    return () => { ignore = true }
  }, [api, refreshKey, reloads])

  function retry() {
    setLoad({ status: 'loading' })
    setReloads((n) => n + 1)
  }

  async function download(item: HistoryItem) {
    setDownloadingId(item.id)
    setDownloadError(null)
    try {
      saveFile(await downloadHistoryFile(item.id, api), item.fileName)
    } catch (e) {
      // 404: the cleanup job removed the file after the list loaded, so the list is out of date.
      const gone = e instanceof ApiRequestError && e.status === 404
      setDownloadError({ message: messageOf(e), gone })
      if (gone) setReloads((n) => n + 1)
    } finally {
      setDownloadingId(null)
    }
  }

  const box = 'rounded-2xl bg-paper p-5 text-sm shadow-sm'

  if (load.status === 'loading') {
    return <p role="status" className={`${box} text-muted`}>Loading your history…</p>
  }
  if (load.status === 'failed') {
    return (
      <div className={`${box} flex items-center justify-between gap-4`}>
        <ErrorMessage message={load.message} />
        <button type="button" onClick={retry} className="rounded-lg border border-line-strong px-3 py-1.5 font-semibold hover:bg-ground">
          Retry
        </button>
      </div>
    )
  }
  if (load.items.length === 0) {
    return (
      <div className="space-y-2">
        <DownloadError error={downloadError} />
        <p className={`${box} text-muted`}>Nothing here yet. Files you send or receive while logged in will appear here.</p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <DownloadError error={downloadError} />
      <ul className="divide-y divide-line rounded-2xl bg-paper shadow-sm">
        {load.items.map((item) => {
          const downloading = downloadingId === item.id
          return (
            <li key={item.id} className="flex items-center gap-3 px-4 py-3">
              <FileIcon file={{ name: item.fileName, type: '' }} className="h-10 w-10 shrink-0" />
              {/* min-w-0 lets this column shrink below its text width, so a long name is cut with "…" */}
              <div className="min-w-0 flex-1">
                <p title={item.fileName} className="truncate text-sm font-semibold">{item.fileName}</p>
                <p className="text-xs text-muted">
                  {item.type === 'SHARED' ? 'Sent' : 'Received'} · {formatBytes(item.size)} ·{' '}
                  <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
                </p>
              </div>
              <button
                type="button"
                onClick={() => void download(item)}
                disabled={downloadingId !== null}
                // Every row's button says "Download", so the name tells screen reader users which file.
                aria-label={`${downloading ? 'Downloading' : 'Download'} ${item.fileName}`}
                className="shrink-0 rounded-lg border border-line-strong px-3 py-1.5 text-sm font-semibold hover:bg-ground disabled:cursor-default disabled:opacity-60"
              >
                {downloading ? 'Downloading…' : 'Download'}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function DownloadError({ error }: { error: { message: string; gone: boolean } | null }) {
  if (!error) return null
  return (
    <div className="space-y-1">
      <ErrorMessage message={error.message} />
      {error.gone && <p className="text-sm text-muted">The file may have expired and been removed. Your history has been updated.</p>}
    </div>
  )
}
