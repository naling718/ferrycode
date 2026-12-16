import { useEffect, useState } from 'react'

type Status = 'idle' | 'copied' | 'failed'

const LABELS: Record<Status, string> = { idle: 'Copy code', copied: 'Copied', failed: "Couldn't copy" }

/** Copies text to the clipboard, then says "Copied" for 2 seconds. className styles the button. */
export default function CopyButton({ text, className = '' }: { text: string; className?: string }) {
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

  return (
    <button
      type="button"
      onClick={copy}
      className={className}
    >
      {/* aria-live: screen readers announce the change to "Copied" */}
      <span aria-live="polite">{LABELS[status]}</span>
    </button>
  )
}
