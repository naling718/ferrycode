import { useEffect, useId, useRef, useState, type PointerEvent } from 'react'
import { useAuth } from '../auth/AuthContext'

/**
 * Top right, only when logged in: the email, which opens a small panel with Log out:
 * on hover with a mouse, on click or tap anywhere, with Enter from the keyboard. Escape or a click
 * elsewhere closes it. Built as a show/hide button (aria-expanded), which screen readers handle reliably.
 */
export default function UserMenu() {
  const { user, checking, logOut } = useAuth()
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  // True when the mouse opened the panel: the click that usually follows must not close it again.
  const openedByHover = useRef(false)

  // While open, a click anywhere outside closes it.
  useEffect(() => {
    if (!open) return
    function closeIfOutside(event: MouseEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('click', closeIfOutside)
    return () => document.removeEventListener('click', closeIfOutside)
  }, [open])

  // Hover only for a real mouse: on a touch screen a tap also fires a "pointer enter",
  // and opening there would make the following click close the panel again.
  function hover(event: PointerEvent, next: boolean) {
    if (event.pointerType !== 'mouse') return
    // Only an actual closed-to-open change counts (the enter event can arrive more than once).
    if (next && !open) openedByHover.current = true
    if (!next) openedByHover.current = false
    setOpen(next)
  }

  function handleClick() {
    if (openedByHover.current) {
      openedByHover.current = false
      return
    }
    setOpen(!open)
  }

  // Logged out, the top stays empty on purpose: a "Log in" button up here would suggest an account is
  // needed to send or receive. The way in is "Log in to save your file history" at the bottom.
  // (Also empty while a stored token is being checked.) The empty box keeps the header's height steady.
  if (checking || !user) return <div className="h-11" />

  return (
    <div
      ref={wrapperRef}
      className="relative"
      onPointerEnter={(event) => hover(event, true)}
      onPointerLeave={(event) => hover(event, false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false)
          buttonRef.current?.focus()
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={handleClick}
        className="flex min-h-11 max-w-56 items-center gap-1 rounded-xl px-3 text-sm font-semibold hover:bg-paper"
      >
        <span className="truncate">{user.email}</span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {/* pt-2 instead of a margin: the gap stays part of the hover area, so moving down to the panel keeps it open. */}
      <div id={panelId} hidden={!open} className="absolute top-full right-0 z-10 pt-2">
        <div className="min-w-40 rounded-xl bg-paper p-1 shadow-lg">
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              logOut()
            }}
            className="min-h-11 w-full rounded-lg px-3 text-left text-sm font-semibold hover:bg-ground"
          >
            Log out
          </button>
        </div>
      </div>
    </div>
  )
}
