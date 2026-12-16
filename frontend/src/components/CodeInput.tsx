import { useId, useState, type Ref } from 'react'
import { CODE_LENGTH, cleanCode } from '../utils/code'

type Props = {
  value: string
  onChange: (code: string) => void
  /** Locked while the code is looked up. Read-only rather than disabled, so the focus stays in the field. */
  readOnly?: boolean
  inputRef?: Ref<HTMLInputElement>
  /** Put the cursor in the first box when the field appears. */
  autoFocus?: boolean
}

/**
 * The code field, drawn as 4 boxes. Underneath it is ONE real input, invisible and stretched over
 * the boxes: so paste, Backspace, phone keyboards and screen readers all work as with any text field.
 * The boxes only display what that input holds. What the user types is cleaned as they type.
 */
export default function CodeInput({ value, onChange, readOnly = false, inputRef, autoFocus = false }: Props) {
  const inputId = useId()
  const messageId = useId()
  const [focused, setFocused] = useState(false)
  // True when the last thing typed had a character codes never use (I, O, 0, 1 or a symbol).
  const [refused, setRefused] = useState(false)

  function handleChange(typed: string) {
    const cleaned = cleanCode(typed)
    // Spaces are dropped silently; anything else that was dropped gets the message.
    const meant = typed.toUpperCase().replace(/\s/g, '').slice(0, CODE_LENGTH + 1)
    setRefused(cleanCode(meant).length < Math.min(meant.length, CODE_LENGTH))
    onChange(cleaned)
  }

  // The box the next character goes into gets the cobalt border and the cursor.
  const activeBox = Math.min(value.length, CODE_LENGTH - 1)

  return (
    <div className="space-y-3">
      <label htmlFor={inputId} className="block text-center text-sm font-semibold text-muted">Enter the 4-character code</label>
      <div className="relative mx-auto w-fit">
        <div aria-hidden="true" className="flex gap-3">
          {Array.from({ length: CODE_LENGTH }, (_, i) => {
            const isActive = focused && !readOnly && i === activeBox
            return (
              <span
                key={i}
                className={`grid h-16 w-14 place-items-center rounded-xl border-[1.5px] bg-paper font-mono text-3xl transition-colors ${
                  isActive ? 'border-signal' : value[i] ? 'border-line-strong' : 'border-line'
                } ${readOnly ? 'opacity-60' : ''}`}
              >
                {value[i] ?? (isActive ? <span className="h-8 w-0.5 animate-blink bg-signal" /> : '')}
              </span>
            )
          })}
        </div>
        <input
          ref={inputRef}
          id={inputId}
          value={value}
          onChange={(event) => handleChange(event.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          readOnly={readOnly}
          autoFocus={autoFocus}
          aria-describedby={messageId}
          // Phones: suggest capitals, no autocorrect or saved-value suggestions.
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          // Invisible but still there to click, tap and type into. 16 px stops iPhones zooming in on focus.
          className="absolute inset-0 h-full w-full cursor-text text-[16px] opacity-0 read-only:cursor-wait"
        />
      </div>
      {/* Always in the page, so screen readers announce the message when it appears. */}
      <p id={messageId} aria-live="polite" className="min-h-5 text-center text-sm text-muted">
        {refused ? 'Codes never use I, O, 0 or 1.' : ''}
      </p>
    </div>
  )
}
