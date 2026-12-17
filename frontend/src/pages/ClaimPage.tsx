import { useEffect, useEffectEvent, useRef, useState, type Ref } from 'react'
import { useParams } from 'react-router'
import { ApiRequestError, api as defaultApi, type ApiClient } from '../api/client'
import { claimFile, getClaimInfo, type ClaimInfo } from '../api/files'
import CodeInput from '../components/CodeInput'
import ErrorMessage from '../components/ErrorMessage'
import FileIcon from '../components/FileIcon'
import { CODE_LENGTH, cleanCode } from '../utils/code'
import { saveFile } from '../utils/download'
import { formatBytes } from '../utils/format'

// The screen says "receive"; the API and this code say "claim" (see the spec's glossary).

/**
 * Where the page is. Each state carries only the data it has, so TypeScript won't let the page
 * read `info` before a file was found, or show a download error when nothing was downloading.
 */
type Step =
  | { name: 'enter' }
  | { name: 'checking' }
  | { name: 'notFound'; message: string }
  | { name: 'failed'; message: string }
  | { name: 'found'; info: ClaimInfo; downloading: boolean; downloaded: boolean; error: string | null }

const primaryButton =
  'min-h-12 rounded-xl bg-signal px-5 font-semibold text-white transition-colors hover:bg-signal-hover disabled:cursor-not-allowed disabled:bg-line disabled:text-muted'
const secondaryButton =
  'min-h-12 rounded-xl border-[1.5px] border-line-strong px-5 font-semibold text-ink transition-colors hover:bg-paper'

function messageOf(e: unknown) {
  return e instanceof ApiRequestError ? e.message : 'Something went wrong. Please try again.'
}

function isNotFound(e: unknown) {
  return e instanceof ApiRequestError && e.status === 404
}

type Props = {
  api?: ApiClient
  /** Called after a successful download, so the History list can show the received file. */
  onClaimed?: () => void
}

export default function ClaimPage({ api = defaultApi, onClaimed }: Props) {
  // A code from a link or QR code (/receive/K7PQ), cleaned like typed input.
  const linkCode = cleanCode(useParams().code ?? '')
  const openedFromLink = linkCode.length === CODE_LENGTH

  const [code, setCode] = useState(linkCode)
  const [step, setStep] = useState<Step>(openedFromLink ? { name: 'checking' } : { name: 'enter' })
  const [focusInput, setFocusInput] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const linkChecked = useRef(false)
  // The last code that was looked up, so the same 4 characters aren't looked up twice
  // (each lookup counts against the backend's limit of 10 per 5 minutes).
  const lastLookedUp = useRef<string | null>(openedFromLink ? linkCode : null)

  /** Looks the code up. GET only: this never uses a code up. */
  async function lookUp(codeToCheck: string) {
    try {
      const info = await getClaimInfo(codeToCheck, api)
      setStep({ name: 'found', info, downloading: false, downloaded: false, error: null })
    } catch (e) {
      setStep(isNotFound(e) ? { name: 'notFound', message: messageOf(e) } : { name: 'failed', message: messageOf(e) })
    }
  }

  // Opened from a link: show the preview straight away. Never download here: for a One-time code
  // that would use it up, for example when a chat app's link preview opens the URL.
  // useEffectEvent: the effect can call this without listing lookUp and linkCode as dependencies,
  // so the effect runs once when the page opens instead of after every render.
  const previewLinkCode = useEffectEvent(() => {
    if (openedFromLink) void lookUp(linkCode)
  })

  useEffect(() => {
    // React's development mode runs effects twice; the ref stops a second request
    // (each one counts against the backend's limit of 10 per 5 minutes).
    if (linkChecked.current) return
    linkChecked.current = true
    previewLinkCode()
  }, [])

  // After a file is found, move the focus to it so screen reader users hear what was found.
  useEffect(() => {
    if (step.name === 'found') headingRef.current?.focus()
  }, [step.name])

  // After "Receive another file", the code field gets the focus back.
  useEffect(() => {
    if (focusInput && step.name === 'enter') inputRef.current?.focus()
  }, [focusInput, step.name])

  /** Looks the code up as soon as the 4th character is in. A lookup is a GET, so it never uses a code up. */
  function handleCodeChange(newCode: string) {
    setCode(newCode)
    if (newCode.length === CODE_LENGTH && newCode !== lastLookedUp.current) {
      lastLookedUp.current = newCode
      setStep({ name: 'checking' })
      void lookUp(newCode)
    } else if (newCode !== code) {
      // Editing the code clears the last result's message.
      setStep({ name: 'enter' })
    }
  }

  /** After a 429, a 503 or no connection: the code itself may be fine, so look it up again. */
  function tryAgain() {
    setStep({ name: 'checking' })
    void lookUp(code)
  }

  async function handleDownload(info: ClaimInfo) {
    setStep({ name: 'found', info, downloading: true, downloaded: false, error: null })
    try {
      const blob = await claimFile(code, api)
      saveFile(blob, info.fileName)
      setStep({ name: 'found', info, downloading: false, downloaded: true, error: null })
      onClaimed?.()
    } catch (e) {
      // 404 here: a One-time code was used by someone else after the preview loaded.
      setStep(
        isNotFound(e)
          ? { name: 'notFound', message: messageOf(e) }
          : { name: 'found', info, downloading: false, downloaded: false, error: messageOf(e) },
      )
    }
  }

  function receiveAnother() {
    setCode('')
    lastLookedUp.current = null
    setStep({ name: 'enter' })
    setFocusInput(true)
  }

  return (
    <section>
      {/* Hidden on screen (the tab already says "Receive file") but kept for screen reader users. */}
      <h1 className="sr-only">Receive a file</h1>

      {step.name === 'found' ? (
        <FoundFile
          step={step}
          headingRef={headingRef}
          onDownload={() => handleDownload(step.info)}
          onReceiveAnother={receiveAnother}
        />
      ) : (
        <div className="space-y-3">
          <div className="rounded-2xl bg-paper px-5 pt-5 pb-3 shadow-sm">
            <CodeInput
              value={code}
              onChange={handleCodeChange}
              readOnly={step.name === 'checking'}
              inputRef={inputRef}
              // Opened from the tab: the user came to type a code. Not from a link: that code is already being looked up.
              autoFocus={!openedFromLink}
            />
          </div>

          {step.name === 'checking' && (
            <p role="status" className="text-center text-sm text-muted">Checking…</p>
          )}
          {step.name === 'notFound' && (
            <div className="space-y-2">
              <ErrorMessage message={step.message} />
              <p className="px-1 text-sm text-muted">The code may be wrong, expired, or already used. Check it and try again.</p>
            </div>
          )}
          {step.name === 'failed' && (
            <>
              <ErrorMessage message={step.message} />
              <button type="button" onClick={tryAgain} className={`w-full ${primaryButton}`}>Try again</button>
            </>
          )}
        </div>
      )}
    </section>
  )
}

type FoundStep = Extract<Step, { name: 'found' }>

type FoundFileProps = {
  step: FoundStep
  headingRef: Ref<HTMLHeadingElement>
  onDownload: () => void
  onReceiveAnother: () => void
}

/** The found file, as a ticket stub in the same style as the Share screen's ticket. */
function FoundFile({ step, headingRef, onDownload, onReceiveAnother }: FoundFileProps) {
  const { info, downloading, downloaded, error } = step
  const usedUp = downloaded && info.mode === 'ONCE'

  return (
    <div className="space-y-3">
      <div className="drop-shadow-sm">
        <div className="ticket-edges animate-print bg-paper px-6 pt-9 pb-10 text-center">
          <div className="flex justify-center">
            <FileIcon file={{ name: info.fileName, type: '' }} />
          </div>
          {/* tabIndex -1: the heading can take focus from code without becoming a Tab stop */}
          <h2 ref={headingRef} tabIndex={-1} title={info.fileName} className="mt-3 truncate font-semibold outline-none">
            {info.fileName}
          </h2>
          <p className="font-mono text-sm text-muted tabular-nums">{formatBytes(info.size)}</p>

          {/* Below the tear line only when there is something to say: the download result, or the One-time warning.
              Unlimited is the normal case and needs no note. */}
          {(downloaded || info.mode === 'ONCE') && (
            <div aria-hidden="true" className="-mx-6 my-6 border-t-[1.5px] border-dashed border-line" />
          )}

          {downloaded ? (
            // role="status": screen readers announce it without interrupting.
            <div role="status" className="space-y-1">
              <p className="font-semibold">Downloaded {info.fileName}.</p>
              {usedUp && <p className="text-sm text-muted">This code has now been used.</p>}
            </div>
          ) : (
            info.mode === 'ONCE' && <p className="text-sm text-muted">One-time: this code stops working after you download.</p>
          )}
        </div>
      </div>

      <ErrorMessage message={error} />

      <div className={usedUp ? '' : 'grid grid-cols-2 gap-3'}>
        {!usedUp && (
          <button type="button" onClick={onDownload} disabled={downloading} className={primaryButton}>
            {downloading ? 'Downloading…' : downloaded ? 'Download again' : 'Download'}
          </button>
        )}
        <button type="button" onClick={onReceiveAnother} className={`${secondaryButton} ${usedUp ? 'w-full' : ''}`}>
          {downloaded ? 'Receive another file' : 'Use another code'}
        </button>
      </div>
    </div>
  )
}
