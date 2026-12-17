import { useEffect, useState } from 'react'

function remainingMs(expiresAt: string) {
  return Math.max(0, Date.parse(expiresAt) - Date.now())
}

function formatMinutes(ms: number) {
  const totalSeconds = Math.ceil(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
}

/**
 * "Expires in 9:41", counting down to the backend's expiresAt.
 * It recalculates from the clock every second instead of subtracting 1 each time,
 * so it stays right even when the browser slows down timers in a background tab.
 */
export default function Countdown({ expiresAt, onExpire }: { expiresAt: string; onExpire: () => void }) {
  const [remaining, setRemaining] = useState(() => remainingMs(expiresAt))

  useEffect(() => {
    const timer = setInterval(() => setRemaining(remainingMs(expiresAt)), 1000)
    return () => clearInterval(timer)
  }, [expiresAt])

  useEffect(() => {
    if (remaining === 0) onExpire()
  }, [remaining, onExpire])

  // role="timer": screen readers know this changes on its own and don't read out every second.
  return (
    <p role="timer" className="rounded-full bg-amber-soft px-2.5 py-1 font-mono text-xs font-medium text-amber-ink tabular-nums">
      Expires in {formatMinutes(remaining)}
    </p>
  )
}
