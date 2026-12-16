import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { ApiRequestError, api as defaultApi, type ApiClient } from '../api/client'
import { shareFile, type ShareResult } from '../api/files'
import { getToken } from '../api/tokenStore'
import CopyButton from '../components/CopyButton'
import Countdown from '../components/Countdown'
import ErrorMessage from '../components/ErrorMessage'
import FileDropZone from '../components/FileDropZone'
import FilePreview from '../components/FilePreview'
import { formatBytes } from '../utils/format'

// The screen says "send"; the API and this code say "share" (see the spec's glossary).

// Spring reads the backend's "50MB" as 50 × 1024 × 1024 bytes.
const MAX_FILE_BYTES = 50 * 1024 * 1024

/** Checks a chosen or dropped selection. Returns an error message, or null if it can be sent. */
function checkFiles(files: File[]): string | null {
  if (files.length > 1) return 'Drop one file at a time'
  if (files[0].size === 0) return 'File must not be empty'
  if (files[0].size > MAX_FILE_BYTES) return 'File must be at most 50 MB'
  return null
}

const primaryButton =
  'min-h-12 rounded-xl bg-signal px-5 font-semibold text-white transition-colors hover:bg-signal-hover disabled:cursor-not-allowed disabled:bg-line disabled:text-muted'
const secondaryButton =
  'min-h-12 rounded-xl border-[1.5px] border-line-strong px-5 font-semibold text-ink transition-colors hover:bg-paper'

/**
 * What the ticket shows: the backend's response, plus the file's name and size, which the response
 * doesn't repeat. This is screen state, not an API type; the API part stays the generated ShareResult.
 */
export type SentFile = { share: ShareResult; fileName: string; size: number; savedToHistory: boolean }

type Props = {
  /** The last send. Kept by App, so it survives switching to the Receive tab and back. */
  result: SentFile | null
  onResult: (result: SentFile | null) => void
  /** Tests pass a client with a fake fetch. */
  api?: ApiClient
}

export default function SharePage({ result, onResult, api = defaultApi }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [oneTime, setOneTime] = useState(false) // D5: Unlimited by default
  const [sharing, setSharing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [justShared, setJustShared] = useState(false)
  // True after Remove or "Send another file", so the drop area gets the focus when it comes back.
  const [focusDropZone, setFocusDropZone] = useState(false)
  const shareButtonRef = useRef<HTMLButtonElement>(null)
  const switchId = useId()
  const hintId = useId()

  // The drop area disappears when a file is chosen, and the focus would go with it.
  // Move it to Send, the next step. (After a failed send the file doesn't change, so this doesn't rerun.)
  useEffect(() => {
    if (file) shareButtonRef.current?.focus()
  }, [file])

  function chooseFiles(files: File[]) {
    if (files.length === 0) return
    const problem = checkFiles(files)
    setError(problem)
    setFile(problem ? null : files[0])
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!file || sharing) return
    setSharing(true)
    setError(null)
    try {
      // Logged in at the moment of sending = the request carried a token = the backend saved it to History.
      const savedToHistory = getToken() !== null
      const share = await shareFile(file, oneTime ? 'ONCE' : 'UNLIMITED', api)
      onResult({ share, fileName: file.name, size: file.size, savedToHistory })
      setJustShared(true)
      setFile(null)
    } catch (e) {
      // The chosen file stays, so the user can just press Send again.
      setError(e instanceof ApiRequestError ? e.message : 'Something went wrong. Please try again.')
    } finally {
      setSharing(false)
    }
  }

  function removeFile() {
    setFile(null)
    setError(null)
    setFocusDropZone(true)
  }

  function shareAnother() {
    onResult(null)
    setJustShared(false)
    setError(null)
    setFocusDropZone(true)
  }

  return (
    <section>
      {/* Hidden on screen (the tab already says "Send file") but kept for screen reader users,
          who move around a page by its headings. */}
      <h1 className="sr-only">Send a file</h1>

      {result ? (
        // key: a new send starts with a fresh "expired" state.
        <Ticket key={result.share.claimCode} sent={result} focusHeading={justShared} onShareAnother={shareAnother} />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          {/* One file at a time: once a file is chosen, it replaces the drop area. */}
          {file ? (
            <ChosenFile file={file} onRemove={removeFile} disabled={sharing} />
          ) : (
            <FileDropZone onFiles={chooseFiles} disabled={sharing} autoFocus={focusDropZone} />
          )}

          <div className="flex items-center justify-between gap-4 rounded-2xl bg-paper px-5 py-4 shadow-sm">
            <div>
              <label htmlFor={switchId} className="font-semibold">One-time code</label>
              <p id={hintId} className="text-sm text-muted">
                {oneTime
                  ? 'The code stops working after the file is received once.'
                  : 'Anyone with the code can receive the file until it expires.'}
              </p>
            </div>
            {/* role="switch" + aria-checked: read out as "One-time code, switch, off". Space toggles it.
                The button is 44 px tall for fingers; the track drawn inside it is smaller. */}
            <button
              id={switchId}
              type="button"
              role="switch"
              aria-checked={oneTime}
              aria-describedby={hintId}
              onClick={() => setOneTime(!oneTime)}
              className="grid h-11 w-14 shrink-0 place-items-center rounded-full"
            >
              <span className={`relative h-7 w-12 rounded-full transition-colors ${oneTime ? 'bg-signal' : 'bg-line-strong'}`}>
                <span
                  className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${oneTime ? 'translate-x-5' : ''}`}
                />
              </span>
            </button>
          </div>

          <ErrorMessage message={error} />

          <button ref={shareButtonRef} type="submit" disabled={!file || sharing} className={`w-full ${primaryButton}`}>
            {sharing ? 'Sending…' : 'Send'}
          </button>
        </form>
      )}
    </section>
  )
}

function ChosenFile({ file, onRemove, disabled }: { file: File; onRemove: () => void; disabled: boolean }) {
  return (
    <div className="rounded-2xl bg-paper p-3 shadow-sm">
      <div className="flex min-h-52 flex-col items-center justify-center gap-1 px-6 py-6 text-center">
        <div className="mb-2">
          <FilePreview file={file} />
        </div>
        {/* min-w-0 + max-w-full let truncate cut a long name with "…"; title shows the full name on hover */}
        <p title={file.name} className="max-w-full min-w-0 truncate font-semibold">{file.name}</p>
        <p className="font-mono text-sm text-muted tabular-nums">{formatBytes(file.size)}</p>
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          className="mt-1 min-h-11 px-3 text-sm text-muted underline underline-offset-4 hover:text-ink disabled:opacity-50"
        >
          Remove
        </button>
      </div>
    </div>
  )
}

type TicketProps = { sent: SentFile; focusHeading: boolean; onShareAnother: () => void }

/** The result: a printed ticket with the code, the timer, the details and the QR code. */
function Ticket({ sent, focusHeading, onShareAnother }: TicketProps) {
  const { share } = sent
  const [expired, setExpired] = useState(() => Date.parse(share.expiresAt) <= Date.now())
  const headingRef = useRef<HTMLHeadingElement>(null)
  const link = `${window.location.origin}/receive/${share.claimCode}`

  // After a send, move the focus to the ticket so screen reader users hear it straight away.
  useEffect(() => {
    if (focusHeading) headingRef.current?.focus()
  }, [focusHeading])

  if (expired) {
    return (
      <div className="space-y-4 rounded-2xl bg-paper p-8 text-center shadow-sm">
        <h2 className="font-semibold">This code has expired.</h2>
        <button type="button" onClick={onShareAnother} className={secondaryButton}>Send another file</button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* The drop shadow sits on a wrapper: the ticket's own mask would cut it off. */}
      <div className="drop-shadow-sm">
        <div className="ticket-edges animate-print bg-paper px-6 pt-9 pb-10 text-center">
          {/* tabIndex -1: the heading can take focus from code without becoming a Tab stop */}
          <h2 ref={headingRef} tabIndex={-1} className="font-mono text-xs tracking-[0.18em] text-muted uppercase outline-none">
            Your code
          </h2>
          <p className="mt-3 font-mono text-6xl font-normal tracking-wider">{share.claimCode}</p>
          <div className="mt-2">
            <Countdown expiresAt={share.expiresAt} onExpire={() => setExpired(true)} />
          </div>

          <div aria-hidden="true" className="-mx-6 my-6 border-t-[1.5px] border-dashed border-line" />

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-left text-sm">
            <div className="col-span-2 min-w-0">
              <dt className="text-muted">File</dt>
              <dd className="truncate font-semibold" title={sent.fileName}>{sent.fileName}</dd>
            </div>
            <div>
              <dt className="text-muted">Size</dt>
              <dd className="font-mono tabular-nums">{formatBytes(sent.size)}</dd>
            </div>
            <div>
              <dt className="text-muted">Can be received</dt>
              <dd className="font-semibold">{share.mode === 'ONCE' ? 'Once' : 'Until it expires'}</dd>
            </div>
          </dl>

          <div aria-hidden="true" className="-mx-6 my-6 border-t-[1.5px] border-dashed border-line" />

          <QRCodeSVG
            value={link}
            size={152}
            fgColor="currentColor"
            bgColor="transparent"
            title="QR code for the receive link"
            className="mx-auto text-ink"
          />
          <a href={link} className="mt-3 inline-block font-mono text-xs break-all text-signal underline underline-offset-4">
            {link}
          </a>
        </div>
      </div>

      {sent.savedToHistory && <p className="text-center text-sm text-muted">Saved to your history for 7 days.</p>}

      <div className="grid grid-cols-2 gap-3">
        <CopyButton text={share.claimCode} className={primaryButton} />
        <button type="button" onClick={onShareAnother} className={secondaryButton}>Send another file</button>
      </div>
    </div>
  )
}
