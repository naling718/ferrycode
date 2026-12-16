import { useEffect, useState } from 'react'

type Status = 'idle' | 'copied' | 'failed'

const LABELS: Record<Status, string> = { idle: 'Copy', copied: 'Copied', failed: "Couldn't copy" }

type Props = {
  text: string
  /** What is being copied, for screen readers: the button reads "Copy code" or "Copy link" while it only shows "Copy". */
  what?: string
  /** 'icon': a small copy icon instead of the word, for a button sitting right next to what it copies. */
  look?: 'text' | 'icon'
  className?: string
}

/** Two overlapping pages, the usual "copy" sign; a tick once copied. Decorative: the button's name says what it does. */
function CopyIcon({ status }: { status: Status }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      {status === 'copied' ? (
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      ) : (
        <>
          <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
          <path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
        </>
      )}
    </svg>
  )
}

/** Copies text to the clipboard, then says "Copied" for 2 seconds. className styles the button. */
export default function CopyButton({ text, what = 'code', look = 'text', className = '' }: Props) {
  const [status, setStatus] = useState<Status>('idle')

  // Go back to "Copy" after 2 seconds. The cleanup stops the timer if the button disappears first.
  useEffect(() => {
    if (status === 'idle') return
    const timer = setTimeout(() => setStatus('idle'), 2000)
    return () => clearTimeout(timer)
  }, [status])

  async function copy() {
    try {
      // The clipboard API only works on https or localhost, so failure is possible.
      await navigator.clipboard.writeText(text)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
  }

  if (look === 'icon') {
    const name = status === 'idle' ? `${LABELS.idle} ${what}` : LABELS[status]
    return (
      // title: the same words as a tooltip for mouse users, since the icon has no text
      <button type="button" onClick={copy} title={name} className={className}>
        <CopyIcon status={status} />
        <span aria-live="polite" className="sr-only">{name}</span>
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={className}
    >
      {/* aria-live: screen readers announce the change to "Copied" */}
      <span aria-live="polite">
        {status === 'idle' ? (
          // On screen just "Copy", since it sits right next to what it copies. Screen readers get "Copy code"
          // in one piece instead (sr-only = hidden on screen, still read out; aria-hidden = shown, not read out).
          <>
            <span aria-hidden="true">{LABELS.idle}</span>
            <span className="sr-only">{`${LABELS.idle} ${what}`}</span>
          </>
        ) : (
          LABELS[status]
        )}
      </span>
    </button>
  )
}
