import { useId, useState, type DragEvent } from 'react'

type Props = {
  onFiles: (files: File[]) => void
  disabled?: boolean
  /** Focus the picker when it appears, for example after the chosen file is removed. */
  autoFocus?: boolean
}

/**
 * A drop area that is also a file picker. The real <input type="file"> is visually hidden but still
 * focusable, and the whole area is its <label>: clicking or tapping it opens the file picker,
 * and keyboard users Tab to it and press Enter or Space.
 * It reports every file it gets; deciding which are allowed is the page's job.
 */
export default function FileDropZone({ onFiles, disabled = false, autoFocus = false }: Props) {
  const inputId = useId()
  const [dragging, setDragging] = useState(false)

  function handleDragOver(event: DragEvent) {
    // Without preventDefault the browser refuses the drop (and would open the file itself).
    event.preventDefault()
    if (!disabled) setDragging(true)
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    if (!disabled) onFiles(Array.from(event.dataTransfer.files))
  }

  return (
    <div className="rounded-2xl bg-paper p-3 shadow-sm">
      <label
        htmlFor={inputId}
        onDragOver={handleDragOver}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex min-h-52 cursor-pointer flex-col items-center justify-center gap-4 rounded-xl border-[1.5px] border-dashed px-6 py-8 text-center transition-colors
          has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-signal
          ${dragging ? 'border-signal bg-signal-soft' : 'border-line hover:border-line-strong hover:bg-signal-soft'}`}
      >
        <span
          aria-hidden="true"
          className={`grid h-12 w-12 place-items-center rounded-full border-[1.5px] border-signal text-signal transition-transform duration-200 ${dragging ? 'scale-110' : ''}`}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </span>
        <span className="max-w-64 text-pretty text-muted">Click to upload or drag a file here</span>
        <input
          id={inputId}
          type="file"
          className="sr-only"
          disabled={disabled}
          autoFocus={autoFocus}
          onChange={(event) => {
            onFiles(Array.from(event.target.files ?? []))
            // Clear the input so choosing the same file again still counts as a change.
            event.target.value = ''
          }}
        />
      </label>
    </div>
  )
}
