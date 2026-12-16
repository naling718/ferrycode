import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { getMe, logIn, register, type User } from '../api/auth'
import { api as defaultApi, type ApiClient } from '../api/client'
import { clearToken, getLastClearReason, getToken, saveToken, subscribe } from '../api/tokenStore'
import AuthDialog from '../components/AuthDialog'
import { AuthContext, type Auth } from './AuthContext'

/**
 * Holds the login state for the whole app and shows the Log in / Sign up dialog.
 * The token itself lives in tokenStore; this component follows it with useSyncExternalStore,
 * React's hook for reading something that changes outside React.
 */
export default function AuthProvider({ children, api = defaultApi }: { children: ReactNode; api?: ApiClient }) {
  const token = useSyncExternalStore(subscribe, getToken)
  const [user, setUser] = useState<User | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  // A token that was stored before this page opened is checked once with GET /me.
  const [checking, setChecking] = useState(() => getToken() !== null)
  const startupCheckDone = useRef(false)
  // True while that startup check runs: a 401 then is not "your session expired" news.
  const startupCheckRunning = useRef(false)
  // The element that opened the dialog, so the focus can go back to it afterwards.
  const opener = useRef<HTMLElement | null>(null)

  // Startup: a stored token gets the user's email. A 401 here clears the token (the middleware does it)
  // quietly: someone opening the page doesn't need a "session expired" message.
  useEffect(() => {
    if (startupCheckDone.current || getToken() === null) return
    startupCheckDone.current = true
    startupCheckRunning.current = true
    getMe(api)
      .then(setUser)
      // 401, or the server can't be reached: start logged out rather than half logged in.
      .catch(() => clearToken('logout'))
      .finally(() => {
        startupCheckRunning.current = false
        setChecking(false)
      })
  }, [api])

  // A 401 during use ends the session: open the dialog and say why.
  useEffect(
    () =>
      subscribe(() => {
        if (getToken() === null && getLastClearReason() === 'expired' && !startupCheckRunning.current) {
          setUser(null)
          setNotice('Your session expired. Please log in again.')
          opener.current = null
          setDialogOpen(true)
        }
      }),
    [],
  )

  const auth = useMemo<Auth>(
    () => ({
      // The user only counts while the token does: when the token goes, the email goes with it.
      user: token ? user : null,
      checking,
      openAuthDialog() {
        opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        setNotice(null)
        setDialogOpen(true)
      },
      logOut() {
        clearToken('logout')
        setUser(null)
      },
    }),
    [token, user, checking],
  )

  async function handleLogIn(email: string, password: string) {
    const { accessToken, expiresIn } = await logIn(email, password, api)
    saveToken(accessToken, expiresIn)
    setUser(await getMe(api))
    closeDialog()
  }

  // D4 in the spec: after creating the account, log in with the same details straight away.
  async function handleSignUp(email: string, password: string) {
    await register(email, password, api)
    await handleLogIn(email, password)
  }

  function closeDialog() {
    setDialogOpen(false)
    // Back to the button that opened the dialog, if it is still on the page: after logging in,
    // "Log in / Sign up" is replaced by the email, and after "session expired" nothing opened it.
    if (opener.current?.isConnected) opener.current.focus()
    opener.current = null
  }

  return (
    <AuthContext.Provider value={auth}>
      {children}
      <AuthDialog open={dialogOpen} notice={notice} onClose={closeDialog} onLogIn={handleLogIn} onSignUp={handleSignUp} />
    </AuthContext.Provider>
  )
}
