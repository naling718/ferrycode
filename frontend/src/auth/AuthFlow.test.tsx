import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { getToken, saveToken } from '../api/tokenStore'
import { apiError, fakeBackend, jsonResponse } from '../test/fakeBackend'
import AuthProvider from './AuthProvider'

const ana = { id: 7, email: 'ana@example.com' }
const loggedIn = () => jsonResponse(200, { accessToken: 'jwt-ana', expiresIn: 3600, tokenType: 'Bearer' })
const me = () => jsonResponse(200, ana)
const shared = () =>
  jsonResponse(201, { claimCode: 'K7PQ', mode: 'UNLIMITED', expiresAt: new Date(Date.now() + 600_000).toISOString() })

/** The whole app, with one fake backend for both the login state and the pages. History is empty unless a test says otherwise. */
function renderApp(routes: Parameters<typeof fakeBackend>[0] = {}) {
  const backend = fakeBackend({ 'GET /api/v1/me/history': () => jsonResponse(200, []), ...routes })
  render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider api={backend.api}>
        <App api={backend.api} />
      </AuthProvider>
    </MemoryRouter>,
  )
  return backend
}

const dialog = () => screen.getByRole('dialog')
const emailField = () => within(dialog()).getByLabelText('Email')
const passwordField = () => within(dialog()).getByLabelText('Password')
/** The toast area: the page's status region that isn't inside the dialog or the History list. */
const toast = () => screen.getAllByRole('status').find((element) => !element.closest('dialog, section'))!
const loginPrompt = () => screen.getByRole('button', { name: 'Log in to save your history.' })
const openDialog = () => userEvent.click(loginPrompt())
const confirmField = () => within(dialog()).getByLabelText('Confirm password')

/** The browser fires "cancel" on the dialog when Escape is pressed; jsdom doesn't, so the test does. */
function pressEscapeInDialog() {
  fireEvent(dialog(), new Event('cancel', { cancelable: true }))
}

describe('Opening and closing the dialog', () => {
  it('has no Log in button at the top when logged out: logging in is only offered for history', () => {
    renderApp()

    expect(within(screen.getByRole('banner')).queryByRole('button')).not.toBeInTheDocument()
    expect(loginPrompt()).toBeInTheDocument()
  })

  it('opens on the Log in form from the bottom of the page, with the focus in Email', async () => {
    renderApp()

    await openDialog()

    expect(screen.getByRole('dialog', { name: 'Log in' })).toBeInTheDocument()
    expect(emailField()).toHaveFocus()
  })

  it('closes with Escape and gives the focus back to the button that opened it', async () => {
    renderApp()
    await openDialog()

    pressEscapeInDialog()

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(loginPrompt()).toHaveFocus()
  })

  it('switches between Log in and Sign up, keeping the email', async () => {
    renderApp()
    await openDialog()
    await userEvent.type(emailField(), 'ana@example.com')

    await userEvent.click(within(dialog()).getByRole('button', { name: 'Sign up' }))
    expect(screen.getByRole('dialog', { name: 'Create an account' })).toBeInTheDocument()
    expect(emailField()).toHaveValue('ana@example.com')
    expect(within(dialog()).getByText('8 to 72 characters')).toBeInTheDocument()

    await userEvent.click(within(dialog()).getByRole('button', { name: 'Log in' }))
    expect(screen.getByRole('dialog', { name: 'Log in' })).toBeInTheDocument()
    expect(emailField()).toHaveValue('ana@example.com')
  })
})

describe('Checking the fields', () => {
  it('says nothing while the email is first typed, checks it on leaving the field, then updates live', async () => {
    renderApp()
    await openDialog()

    await userEvent.type(emailField(), 'ana')
    expect(within(dialog()).queryByText('Enter a valid email address.')).not.toBeInTheDocument()

    await userEvent.tab()
    expect(within(dialog()).getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(emailField()).toHaveAttribute('aria-invalid', 'true')
    expect(emailField()).toHaveAccessibleDescription('Enter a valid email address.')

    await userEvent.type(emailField(), '@example.com')
    expect(within(dialog()).queryByText('Enter a valid email address.')).not.toBeInTheDocument()
    expect(emailField()).not.toHaveAttribute('aria-invalid')
  })

  it('shows every problem on Log in and puts the focus on the first one, without sending', async () => {
    const { requests } = renderApp()
    await openDialog()

    await userEvent.click(within(dialog()).getByRole('button', { name: 'Log in' }))

    expect(within(dialog()).getByText('Email is required.')).toBeInTheDocument()
    expect(within(dialog()).getByText('Password is required.')).toBeInTheDocument()
    expect(emailField()).toHaveFocus()
    expect(requests).toHaveLength(0)
  })

  it('does not check the password length on Log in', async () => {
    renderApp({ 'POST /api/v1/auth/login': () => apiError(401, 'Invalid email or password') })
    await openDialog()

    await userEvent.type(emailField(), 'ana@example.com')
    await userEvent.type(passwordField(), 'short')
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Log in' }))

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('Invalid email or password')
    expect(within(dialog()).queryByText(/8 to 72/)).not.toBeInTheDocument()
    // The emptied password doesn't add "Password is required." under the server's message.
    expect(within(dialog()).queryByText('Password is required.')).not.toBeInTheDocument()
  })
})

describe('Logging in', () => {
  it('shows the email at the top and the History area after logging in', async () => {
    const { requests } = renderApp({ 'POST /api/v1/auth/login': loggedIn, 'GET /api/v1/me': me })
    await openDialog()

    await userEvent.type(emailField(), 'ana@example.com')
    await userEvent.type(passwordField(), 'secret123')
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('button', { name: 'ana@example.com' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(toast()).toHaveTextContent('Logged in as ana@example.com')
    expect(await screen.findByText(/Nothing here yet/)).toBeInTheDocument()
    expect(getToken()).toBe('jwt-ana')
    // GET /me carried the new token.
    expect(requests[1].headers.get('Authorization')).toBe('Bearer jwt-ana')
  })

  it("shows the backend's message for wrong credentials, clears the password and keeps the email", async () => {
    renderApp({ 'POST /api/v1/auth/login': () => apiError(401, 'Invalid email or password') })
    await openDialog()

    await userEvent.type(emailField(), 'ana@example.com')
    await userEvent.type(passwordField(), 'wrong-password')
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Log in' }))

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('Invalid email or password')
    expect(passwordField()).toHaveValue('')
    expect(emailField()).toHaveValue('ana@example.com')
    expect(getToken()).toBeNull()
    expect(toast()).toBeEmptyDOMElement() // no "Logged in" news after a failure
  })

  it('removes the error as soon as the user types again, so it never looks like the answer to the next try', async () => {
    renderApp({ 'POST /api/v1/auth/login': () => apiError(401, 'Invalid email or password') })
    await openDialog()

    await userEvent.type(emailField(), 'ana@example.com')
    await userEvent.type(passwordField(), 'wrong-password')
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Log in' }))
    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('Invalid email or password')

    await userEvent.type(passwordField(), 'x')
    expect(within(dialog()).queryByText('Invalid email or password')).not.toBeInTheDocument()
  })

  it('can show the password while typing it', async () => {
    renderApp()
    await openDialog()
    await userEvent.type(passwordField(), 'secret123')

    await userEvent.click(within(dialog()).getByRole('button', { name: 'Show password' }))

    expect(passwordField()).toHaveAttribute('type', 'text')
    expect(passwordField()).toHaveValue('secret123')
  })

  it('shows Logging in… and cannot be closed while the request runs', async () => {
    let finish: (response: Response) => void = () => {}
    renderApp({ 'POST /api/v1/auth/login': () => new Promise<Response>((resolve) => (finish = resolve)), 'GET /api/v1/me': me })
    await openDialog()
    await userEvent.type(emailField(), 'ana@example.com')
    await userEvent.type(passwordField(), 'secret123')

    await userEvent.click(within(dialog()).getByRole('button', { name: 'Log in' }))

    expect(within(dialog()).getByRole('button', { name: 'Logging in…' })).toBeDisabled()
    pressEscapeInDialog()
    expect(dialog()).toBeInTheDocument()

    finish(loggedIn())
    expect(await screen.findByRole('button', { name: 'ana@example.com' })).toBeInTheDocument()
  })

  it('keeps a send result on the page while logging in', async () => {
    renderApp({ 'POST /api/v1/file/share': shared, 'POST /api/v1/auth/login': loggedIn, 'GET /api/v1/me': me })
    await userEvent.upload(screen.getByLabelText(/Click to upload/), new File(['hi'], 'notes.txt'))
    await userEvent.click(screen.getByRole('button', { name: 'Share' }))
    expect(await screen.findByText('K7PQ')).toBeInTheDocument()

    await openDialog()
    await userEvent.type(emailField(), 'ana@example.com')
    await userEvent.type(passwordField(), 'secret123')
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('button', { name: 'ana@example.com' })).toBeInTheDocument()
    expect(screen.getByText('K7PQ')).toBeInTheDocument()
  })
})

describe('Signing up', () => {
  it('rejects a password shorter than 8 characters without sending anything', async () => {
    const { requests } = renderApp()
    await openDialog()
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Sign up' }))

    await userEvent.type(emailField(), 'ana@example.com')
    await userEvent.type(passwordField(), 'short')
    await userEvent.type(confirmField(), 'short')
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Create account' }))

    expect(within(dialog()).getByText('Password must be 8 to 72 characters.')).toBeInTheDocument()
    expect(passwordField()).toHaveAttribute('aria-invalid', 'true')
    expect(requests).toHaveLength(0)
  })

  it("refuses passwords that don't match without sending anything", async () => {
    const { requests } = renderApp()
    await openDialog()
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Sign up' }))

    await userEvent.type(emailField(), 'ana@example.com')
    await userEvent.type(passwordField(), 'secret123')
    await userEvent.type(confirmField(), 'secret124')
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Create account' }))

    expect(within(dialog()).getByText("Passwords don't match.")).toBeInTheDocument()
    expect(confirmField()).toHaveFocus()
    expect(requests).toHaveLength(0)
  })

  it('shows and hides both password fields with one button', async () => {
    renderApp()
    await openDialog()
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Sign up' }))
    const eye = within(dialog()).getByRole('button', { name: 'Show password' })
    expect(passwordField()).toHaveAttribute('type', 'password')
    expect(eye).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(eye)

    expect(passwordField()).toHaveAttribute('type', 'text')
    expect(confirmField()).toHaveAttribute('type', 'text')
    expect(eye).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(eye)
    expect(passwordField()).toHaveAttribute('type', 'password')
    expect(confirmField()).toHaveAttribute('type', 'password')
  })

  it('creates the account, then logs in by itself (D4)', async () => {
    const { requests } = renderApp({
      'POST /api/v1/auth/register': () => jsonResponse(201, ana),
      'POST /api/v1/auth/login': loggedIn,
      'GET /api/v1/me': me,
    })
    await openDialog()
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Sign up' }))

    await userEvent.type(emailField(), 'ana@example.com')
    await userEvent.type(passwordField(), 'secret123')
    await userEvent.type(confirmField(), 'secret123')
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('button', { name: 'ana@example.com' })).toBeInTheDocument()
    expect(toast()).toHaveTextContent("Account created. You're logged in.")
    // Then the History list loads; only the sign-up order matters here.
    expect(requests.map((r) => new URL(r.url).pathname).slice(0, 3)).toEqual(['/api/v1/auth/register', '/api/v1/auth/login', '/api/v1/me'])
  })

  it('offers Log in instead when the email is already registered, keeping the email', async () => {
    renderApp({ 'POST /api/v1/auth/register': () => apiError(409, 'Email is already registered') })
    await openDialog()
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Sign up' }))
    await userEvent.type(emailField(), 'ana@example.com')
    await userEvent.type(passwordField(), 'secret123')
    await userEvent.type(confirmField(), 'secret123')
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Create account' }))

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('Email is already registered')
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Log in instead' }))

    expect(screen.getByRole('dialog', { name: 'Log in' })).toBeInTheDocument()
    expect(emailField()).toHaveValue('ana@example.com')
  })
})

describe('Being logged in', () => {
  it('logs out from the menu on the email', async () => {
    saveToken('jwt-ana', 3600)
    renderApp({ 'GET /api/v1/me': me })

    await userEvent.click(await screen.findByRole('button', { name: 'ana@example.com' }))
    expect(screen.getByRole('button', { name: 'ana@example.com' })).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))

    expect(loginPrompt()).toBeInTheDocument()
    expect(within(screen.getByRole('banner')).queryByRole('button')).not.toBeInTheDocument()
    expect(getToken()).toBeNull()
    expect(toast()).toHaveTextContent('Logged out')
  })

  it('opens the menu on hover with a mouse, and the click that follows keeps it open', async () => {
    saveToken('jwt-ana', 3600)
    renderApp({ 'GET /api/v1/me': me })
    const emailButton = await screen.findByRole('button', { name: 'ana@example.com' })

    await userEvent.hover(emailButton)
    expect(emailButton).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(emailButton)
    expect(emailButton).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(emailButton)
    expect(emailButton).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes the menu with Escape and puts the focus back on the email', async () => {
    saveToken('jwt-ana', 3600)
    renderApp({ 'GET /api/v1/me': me })
    const emailButton = await screen.findByRole('button', { name: 'ana@example.com' })

    await userEvent.click(emailButton)
    await userEvent.keyboard('{Escape}')

    expect(emailButton).toHaveAttribute('aria-expanded', 'false')
    expect(emailButton).toHaveFocus()
  })

  it('starts logged out, quietly, when the stored token is refused', async () => {
    saveToken('jwt-old', 3600)
    renderApp({ 'GET /api/v1/me': () => apiError(401, 'Login required') })

    expect(await screen.findByRole('button', { name: 'Log in to save your history.' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('sends with the token, and asks to log in again when the session ends', async () => {
    saveToken('jwt-ana', 3600)
    let sends = 0
    const { requests } = renderApp({
      'GET /api/v1/me': me,
      'POST /api/v1/file/share': () => (++sends === 1 ? shared() : apiError(401, 'Login required')),
    })
    await screen.findByRole('button', { name: 'ana@example.com' })

    await userEvent.upload(screen.getByLabelText(/Click to upload/), new File(['hi'], 'notes.txt'))
    await userEvent.click(screen.getByRole('button', { name: 'Share' }))
    // (The sent file then shows in the History list: see HistoryPanel.test.tsx.)
    await screen.findByRole('heading', { name: 'Your code' })
    const send = requests.find((r) => r.method === 'POST' && r.url.endsWith('/file/share'))
    expect(send?.headers.get('Authorization')).toBe('Bearer jwt-ana')

    // The token is no longer accepted on the next send.
    await userEvent.click(screen.getByRole('button', { name: 'Share another file' }))
    await userEvent.upload(screen.getByLabelText(/Click to upload/), new File(['hi'], 'notes.txt'))
    await userEvent.click(screen.getByRole('button', { name: 'Share' }))

    expect(await screen.findByRole('dialog', { name: 'Log in' })).toBeInTheDocument()
    expect(within(dialog()).getByRole('status')).toHaveTextContent('Your session expired. Please log in again.')
    expect(within(screen.getByRole('banner')).queryByRole('button')).not.toBeInTheDocument()
  })
})
