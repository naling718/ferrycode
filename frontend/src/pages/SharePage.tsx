import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { ApiRequestError, api as defaultApi, type ApiClient } from '../api/client'
import { shareFile, type ShareResult } from '../api/files'
import CopyButton from '../components/CopyButton'
import Countdown from '../components/Countdown'
import ErrorMessage from '../components/ErrorMessage'
import FileDropZone from '../components/FileDropZone'
import FileIcon from '../components/FileIcon'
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
export type SentFile = { share: ShareResult; fileName: string; size: number }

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
      const share = await shareFile(file, oneTime ? 'ONCE' : 'UNLIMITED', api)
      onResult({ share, fileName: file.name, size: file.size })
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

/** The result: a printed ticket. The main part holds the timer, code, link and QR code; the stub below the tear line holds the file. */
function Ticket({ sent, focusHeading, onShareAnother }: TicketProps) {
  const { share } = sent
  const [expired, setExpired] = useState(() => Date.parse(share.expiresAt) <= Date.now())
  const headingRef = useRef<HTMLHeadingElement>(null)
  const link = `${window.location.origin}/receive/${share.claimCode}`

  // After a send, move the focus to the ticket so screen reader users hear it straight away.
  useEffect(() => {
    if (focusHeading) headingRef.current?.focus()
  }, [focusHeading])

  // When the code runs out while on the page, the focused copy button disappears with it, so move the focus
  // to the expired message: screen reader users hear it, and Tab continues from the ticket.
  function expire() {
    setExpired(true)
    requestAnimationFrame(() => headingRef.current?.focus())
  }

  if (expired) {
    // The code, link and QR code are gone: they would only lead to a code that no longer works.
    // The stub stays, so it's clear which file the expired code was for.
    return (
      <div className="space-y-3">
        <div className="drop-shadow-[0_8px_18px_rgb(21_24_30_/_0.10)]">
          <div className="ticket-edges bg-paper">
            <div className="px-6 pt-10 pb-8 text-center">
              <h2 ref={headingRef} tabIndex={-1} className="font-semibold outline-none">This code has expired.</h2>
            </div>
            <TicketStub sent={sent} />
          </div>
        </div>
        <button type="button" onClick={onShareAnother} className={`w-full ${secondaryButton}`}>Send another file</button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* The shadow sits on a wrapper: the ticket's own mask would cut it off. */}
      <div className="drop-shadow-[0_8px_18px_rgb(21_24_30_/_0.10)]">
        <div className="ticket-edges animate-print bg-paper">
          {/* The main ticket: everything needed to pick the file up. */}
          <div className="px-6 pt-9 pb-6">
            <div className="flex items-center justify-between gap-3">
              {/* tabIndex -1: the heading can take focus from code without becoming a Tab stop */}
              <h2 ref={headingRef} tabIndex={-1} className="font-mono text-xs tracking-[0.18em] text-muted uppercase outline-none">
                Your code
              </h2>
              <Countdown expiresAt={share.expiresAt} onExpire={expire} />
            </div>

            {/* The code is centred on its own; the icon hangs off its right edge (absolute), so it doesn't push the code off-centre. */}
            <div className="mt-5 text-center">
              <div className="relative inline-block">
                <p className="font-mono text-5xl tracking-wider tabular-nums sm:text-6xl">{share.claimCode}</p>
                <CopyButton
                  text={share.claimCode}
                  what="code"
                  look="icon"
                  className="absolute top-1/2 left-full ml-1 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition-colors hover:bg-ground hover:text-ink"
                />
              </div>
            </div>

            <div className="mt-5 flex items-stretch overflow-hidden rounded-lg border border-line">
              {/* The address is cut with "…" when space runs out, but "/receive/CODE" never is: the code is the part that matters.
                  "https://" is left out on screen only; the copied link and the QR code keep it. */}
              <a href={link} className="flex min-w-0 flex-1 px-3 py-2.5 font-mono text-xs text-signal underline-offset-4 hover:underline">
                <span className="truncate">{window.location.host}</span>
                <span className="shrink-0">/receive/{share.claimCode}</span>
              </a>
              <CopyButton text={link} what="link" className="shrink-0 border-l border-line px-3 text-sm font-semibold hover:bg-ground" />
            </div>

            <QRCodeSVG
              value={link}
              size={144}
              fgColor="currentColor"
              bgColor="transparent"
              title="QR code for the receive link"
              className="mx-auto mt-6 text-ink"
            />
          </div>

          <TicketStub sent={sent} />
        </div>
      </div>

      <button type="button" onClick={onShareAnother} className={`w-full ${secondaryButton}`}>Send another file</button>
    </div>
  )
}

/** The tear-off stub, after the dashed line: the file that was sent. The same in the live and the expired ticket. */
function TicketStub({ sent }: { sent: SentFile }) {
  return (
    <div className="flex items-center gap-3 border-t-[1.5px] border-dashed border-line bg-stub px-6 pt-4 pb-7">
      <FileIcon file={{ name: sent.fileName, type: '' }} className="h-8 w-8 shrink-0" />
      <p title={sent.fileName} className="min-w-0 flex-1 truncate text-sm font-semibold">{sent.fileName}</p>
      <p className="shrink-0 font-mono text-xs text-muted tabular-nums">{formatBytes(sent.size)}</p>
      {/* Only One-time is marked: Unlimited is the default, and the sender must know only one person can receive it. */}
      {sent.share.mode === 'ONCE' && (
        <span className="shrink-0 rounded bg-ground px-1.5 py-0.5 text-xs font-medium text-muted">One-time</span>
      )}
    </div>
  )
}
