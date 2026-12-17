import { useEffect, useState } from 'react'

export type ToastMessage = {
  text: string
  /** Changes for every new toast, so the same text twice in a row still restarts the timer. */
  id: number
}

const SHOW_FOR_MS = 4000

/**
 * A short message at the bottom of the page that goes away by itself.
 * The role="status" area is always on the page, even when empty: screen readers only announce changes
 * inside a live area they already know about, so adding the area and the text together could go unheard.
 */
export default function Toast({ message, onClose }: { message: ToastMessage | null; onClose: () => void }) {
  // Hovering pauses the timer, so a slow reader can finish.
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (!message || paused) return
    const timer = setTimeout(onClose, SHOW_FOR_MS)
    return () => clearTimeout(timer)
  }, [message, paused, onClose])

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      {message && (
        <div
          key={message.id}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          className="pointer-events-auto flex animate-toast items-center gap-1 rounded-full bg-ink py-1.5 pr-1.5 pl-5 text-sm font-medium text-white shadow-lg"
        >
          {message.text}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close message"
            className="grid h-8 w-8 place-items-center rounded-full text-white/70 transition-colors hover:bg-white/15 hover:text-white"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
      )}
    </div>
  )
}
