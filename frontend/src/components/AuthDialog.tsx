import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type Ref } from 'react'
import { ApiRequestError } from '../api/client'
import ErrorMessage from './ErrorMessage'

type Mode = 'login' | 'signup'

type Props = {
  open: boolean
  /** A message above the form, for example "Your session expired. Please log in again." */
  notice: string | null
  onClose: () => void
  /** Resolve on success; throw an ApiRequestError to show its message. */
  onLogIn: (email: string, password: string) => Promise<void>
  onSignUp: (email: string, password: string) => Promise<void>
}

/**
 * Log in and Sign up, in the browser's own <dialog> element. showModal() gives, for free: the page
 * behind can't be clicked or tabbed into, Escape closes it, and it sits above everything with a backdrop.
 */
export default function AuthDialog({ open, notice, onClose, onLogIn, onSignUp }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)

  // The dialog element is opened and closed with its own methods, so an effect keeps it in step with `open`.
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="auth-dialog-title"
      // Escape fires "cancel". While a request runs the dialog stays open; otherwise React closes it.
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
      // A click on the dialog element itself is a click on the backdrop (the content fills the box).
      onClick={(event) => {
        if (event.target === dialogRef.current && !busy) onClose()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-paper p-0 text-ink shadow-xl backdrop:bg-ink/40"
    >
      {/* Rendered only while open, so every opening starts fresh on the Log in form. */}
      {open && <AuthForms notice={notice} busy={busy} setBusy={setBusy} onClose={onClose} onLogIn={onLogIn} onSignUp={onSignUp} />}
    </dialog>
  )
}

type FormsProps = Omit<Props, 'open'> & { busy: boolean; setBusy: (busy: boolean) => void }

type Field = 'email' | 'password' | 'confirm'
type FieldErrors = Partial<Record<Field, string>>

// Simple on purpose: something@something.something. The backend has the final say.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** What is wrong with each field right now. Computed on every render, so messages update live. */
function validate(mode: Mode, email: string, password: string, confirm: string): FieldErrors {
  const errors: FieldErrors = {}
  if (!email.trim()) errors.email = 'Email is required.'
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address.'
  if (!password) errors.password = 'Password is required.'
  // Log in never hints at the password rules; only Sign up checks them.
  else if (mode === 'signup' && (password.length < 8 || password.length > 72)) errors.password = 'Password must be 8 to 72 characters.'
  if (mode === 'signup' && password !== confirm) errors.confirm = "Passwords don't match."
  return errors
}

const NOTHING_TOUCHED: Record<Field, boolean> = { email: false, password: false, confirm: false }

function AuthForms({ notice, busy, setBusy, onClose, onLogIn, onSignUp }: FormsProps) {
  const [mode, setMode] = useState<Mode>('login')
  // Shared by both forms: switching keeps what was typed.
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  // One switch for both password fields: whoever reveals the password wants to compare the two.
  const [showPassword, setShowPassword] = useState(false)
  // A field's message only shows once the user has left it (or pressed the button): no complaints
  // while someone is still typing for the first time. After that, it updates on every keystroke.
  const [touched, setTouched] = useState(NOTHING_TOUCHED)
  // From the server: not about one field ("Invalid email or password", "Email is already registered").
  const [serverError, setServerError] = useState<{ message: string; status: number } | null>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const confirmRef = useRef<HTMLInputElement>(null)
  const ids = { email: useId(), password: useId(), confirm: useId(), hint: useId() }
  const isLogin = mode === 'login'

  const errors = validate(mode, email, password, confirm)
  const shown = (field: Field) => (touched[field] ? errors[field] : undefined)
  const touch = (field: Field) => setTouched((t) => ({ ...t, [field]: true }))

  // The email field gets the focus when the dialog opens and when the form switches.
  useEffect(() => {
    emailRef.current?.focus()
  }, [mode])

  function switchTo(next: Mode) {
    setMode(next)
    clearPasswords()
    setShowPassword(false)
    setTouched(NOTHING_TOUCHED)
    setServerError(null)
  }

  // Typing again starts a new attempt: an answer to the last one would only look like an answer to this one.
  function edit(setValue: (value: string) => void) {
    return (value: string) => {
      setValue(value)
      setServerError(null)
    }
  }

  function clearPasswords() {
    setPassword('')
    setConfirm('')
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const fields: Field[] = isLogin ? ['email', 'password'] : ['email', 'password', 'confirm']
    const firstProblem = fields.find((field) => errors[field])
    if (firstProblem) {
      // Show every message at once and take the user to the first one.
      setTouched({ email: true, password: true, confirm: true })
      const refFor = { email: emailRef, password: passwordRef, confirm: confirmRef }
      refFor[firstProblem].current?.focus()
      return
    }
    setBusy(true)
    setServerError(null)
    try {
      await (isLogin ? onLogIn : onSignUp)(email.trim(), password)
    } catch (e) {
      setServerError(
        e instanceof ApiRequestError ? { message: e.message, status: e.status } : { message: 'Something went wrong. Please try again.', status: 0 },
      )
      // Never leave a wrong password in the field. The emptied fields don't count as touched,
      // so "Password is required." doesn't appear on top of the server's message.
      clearPasswords()
      setTouched((t) => ({ ...t, password: false, confirm: false }))
    } finally {
      setBusy(false)
    }
  }

  const linkButton = 'font-semibold text-signal underline underline-offset-4 disabled:opacity-50'

  return (
    <div className="p-6 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <h2 id="auth-dialog-title" className="text-xl font-semibold">{isLogin ? 'Log in' : 'Create an account'}</h2>
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Close"
          className="-mt-2 -mr-2 grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-ground hover:text-ink disabled:opacity-50"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      {notice && <p role="status" className="mt-3 rounded-xl bg-signal-soft px-4 py-3 text-sm">{notice}</p>}

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-2">
        <FormField id={ids.email} label="Email" error={shown('email')}>
          <input
            ref={emailRef}
            id={ids.email}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => edit(setEmail)(event.target.value)}
            onBlur={() => touch('email')}
            {...invalidProps(ids.email, shown('email'))}
            className={fieldClass(shown('email'))}
          />
        </FormField>

        <FormField id={ids.password} label="Password" error={shown('password')} hint={isLogin ? undefined : { id: ids.hint, text: '8 to 72 characters' }}>
          <PasswordInput
            inputRef={passwordRef}
            id={ids.password}
            value={password}
            onChange={edit(setPassword)}
            onBlur={() => touch('password')}
            visible={showPassword}
            onToggle={() => setShowPassword(!showPassword)}
            // Lets password managers fill in a saved password, or offer a new one on Sign up.
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            error={shown('password')}
            hintId={isLogin ? undefined : ids.hint}
          />
        </FormField>

        {!isLogin && (
          <FormField id={ids.confirm} label="Confirm password" error={shown('confirm')}>
            <input
              ref={confirmRef}
              id={ids.confirm}
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => edit(setConfirm)(event.target.value)}
              onBlur={() => touch('confirm')}
              {...invalidProps(ids.confirm, shown('confirm'))}
              className={fieldClass(shown('confirm'))}
            />
          </FormField>
        )}

        {serverError && (
          <div className="space-y-1">
            <ErrorMessage message={serverError.message} />
            {!isLogin && serverError.status === 409 && (
              <button type="button" onClick={() => switchTo('login')} className={`text-sm ${linkButton}`}>Log in instead</button>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="min-h-12 w-full rounded-xl bg-signal px-5 font-semibold text-white transition-colors hover:bg-signal-hover disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
        >
          {isLogin ? (busy ? 'Logging in…' : 'Log in') : busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="mt-5 text-center text-sm">
        {isLogin ? "Don't have an account? " : 'Already have an account? '}
        <button type="button" onClick={() => switchTo(isLogin ? 'signup' : 'login')} disabled={busy} className={linkButton}>
          {isLogin ? 'Sign up' : 'Log in'}
        </button>
      </p>
      <p className="mt-3 text-center text-sm text-muted">You don't need an account to share or receive files.</p>
    </div>
  )
}

/** Red border when the field has a problem, cobalt when focused otherwise. */
function fieldClass(error: string | undefined) {
  return `w-full rounded-xl border-[1.5px] bg-paper px-4 py-3 text-base focus:outline-none ${
    error ? 'border-error' : 'border-line-strong focus:border-signal'
  }`
}

/** Tells screen readers the field is invalid and which text explains why. */
function invalidProps(id: string, error: string | undefined, hintId?: string) {
  const describedBy = [hintId, error ? `${id}-error` : undefined].filter(Boolean).join(' ')
  return { 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy || undefined }
}

type FormFieldProps = { id: string; label: string; error?: string; hint?: { id: string; text: string }; children: ReactNode }

/** A label, the field, an optional hint, and the field's message in red text under it. */
function FormField({ id, label, error, hint, children }: FormFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
      {/* The gap above the input lives here, not on the input: the eye button is centred on the box around
          the password input, and a margin inside that box would push it off-centre. */}
      <div className="mt-1">{children}</div>
      {/* One line is always kept under each field (min-h-5 = one line of small text), so an error appearing
          doesn't push everything down and grow the dialog. */}
      <p id={error ? `${id}-error` : hint?.id} className={`mt-1 min-h-5 text-sm ${error ? 'text-error' : 'text-muted'}`}>
        {error ?? hint?.text}
      </p>
    </div>
  )
}

type PasswordInputProps = {
  inputRef: Ref<HTMLInputElement>
  id: string
  value: string
  onChange: (value: string) => void
  onBlur: () => void
  visible: boolean
  onToggle: () => void
  autoComplete: string
  error?: string
  hintId?: string
}

/** A password field with an eye button that shows or hides what was typed. */
function PasswordInput({ inputRef, id, value, onChange, onBlur, visible, onToggle, autoComplete, error, hintId }: PasswordInputProps) {
  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={id}
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        {...invalidProps(id, error, error ? undefined : hintId)}
        // Room on the right for the eye button.
        className={`${fieldClass(error)} pr-14`}
      />
      {/* aria-pressed: screen readers say "Show password, toggle button, pressed/not pressed". */}
      <button
        type="button"
        onClick={onToggle}
        aria-label="Show password"
        aria-pressed={visible}
        // Hover tints the background, not the icon: a darker icon under the mouse looked like the click hadn't registered.
        className="absolute top-1/2 right-1.5 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-muted transition-colors hover:bg-ground"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
          {visible && <path d="M4 4l16 16" />}
        </svg>
      </button>
    </div>
  )
}
