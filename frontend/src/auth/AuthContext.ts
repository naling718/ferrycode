import { createContext, useContext } from 'react'
import type { User } from '../api/auth'

/** What any part of the page can know and do about logging in. */
export type Auth = {
  /** The logged-in user, or null. */
  user: User | null
  /** True while a stored token is being checked at startup (GET /me), so the top bar doesn't flash "Log in". */
  checking: boolean
  /** Opens the Log in / Sign up dialog, always on the Log in form. */
  openAuthDialog: () => void
  logOut: () => void
}

export const AuthContext = createContext<Auth | null>(null)

/** The login state. Must be used inside <AuthProvider>. */
export function useAuth(): Auth {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>')
  return auth
}
