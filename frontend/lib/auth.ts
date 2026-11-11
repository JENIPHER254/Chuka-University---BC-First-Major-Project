'use client'

/**
 * Portal sign-in and the UI session.
 *
 * Authentication is the API's job: `POST /api/v1/auth/login` verifies a scrypt
 * hash server-side and returns a short-lived JWT. This module stores that token
 * (see `lib/api/session.ts`) and a small UI session — a display name, an email and
 * the role the sidebar navigates by — so pages never have to read the token or a
 * JWT claim themselves.
 *
 * Two things are deliberately absent:
 *  - No role may be chosen by the browser. The token's role claim is the only
 *    authority; `role` here is a *view* of it, and the API re-checks every request.
 *  - No simulated success. If the API is unreachable or rejects the credentials,
 *    sign-in fails and says so.
 */

import { getAccessToken, setAccessToken, clearAccessToken } from '@/lib/api/session'
import { request } from '@/lib/api/client'

const SESSION_KEY = 'erp.session'
const REMEMBER_KEY = 'erp.remember'

export type Session = {
  name: string
  email: string
  /** UI role label (see `lib/roles.ts`), derived from the token's role claim. */
  role: string
  /**
   * True until the account replaces the administrator's temporary password. The API
   * refuses every other endpoint while this is set; the shell shows only the change
   * form.
   */
  mustChangePassword?: boolean
}

/** Response of `POST /api/v1/auth/login`. */
type LoginResponse = {
  accessToken: string
  tokenType: string
  expiresIn: number
  user: { id: string; email: string; name: string; role: string; mustChangePassword?: boolean }
}

/**
 * API role → the label this app navigates by.
 *
 * The API roles are named after the AL permission sets (`ADMIN`, `HOD`, `DEAN`, …);
 * the UI labels predate them. The mapping lives here, in one place, so a rename on
 * either side is a one-line change instead of a hunt through components.
 *
 * These roles are issued by the API from the Business Central portal-user record.
 * Keep every API role explicit: the safe fallback is Student, so omitting a role
 * here silently gives a legitimate staff member the wrong dashboard.
 */
const UI_ROLE_BY_API_ROLE: Record<string, string> = {
  ADMIN: 'System Administrator',
  ADMISSIONS_OFFICER: 'Admissions Officer',
  REGISTRAR: 'Registrar',
  FINANCE: 'Finance Officer',
  HOD: 'Head of Department',
  DEAN: 'Dean',
  LECTURER: 'Lecturer',
  VICE_CHANCELLOR: 'Vice-Chancellor',
  STUDENT: 'Student',
}

/** Unknown roles fall back to the least-privileged view, never to an admin one. */
export function uiRoleForApiRole(apiRole: string | null | undefined): string {
  if (!apiRole) return 'Student'
  return UI_ROLE_BY_API_ROLE[apiRole] ?? 'Student'
}

/* ------------------------------------------------------------------ */
/* Session access                                                       */
/* ------------------------------------------------------------------ */

export function rememberMeEnabled(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return localStorage.getItem(REMEMBER_KEY) === 'true'
  } catch {
    return false
  }
}

export function setRememberMe(enabled: boolean): void {
  try {
    localStorage.setItem(REMEMBER_KEY, String(enabled))
  } catch {
    /* storage disabled — the session simply will not persist */
  }
}

/**
 * The signed-in session, or null.
 *
 * A session without a usable token is not a session: the API would reject every
 * request with 401, so the user is treated as signed out and sent to /login. This
 * is also what makes an expired token behave correctly on the next navigation.
 */
export function getSession(): Session | null {
  if (typeof window === 'undefined') return null

  if (!getAccessToken()) {
    clearStoredSession()
    return null
  }

  for (const store of [sessionStorage, localStorage]) {
    try {
      const raw = store.getItem(SESSION_KEY)
      if (raw) return JSON.parse(raw) as Session
    } catch {
      /* corrupted entry — treat as signed out */
    }
  }

  return null
}

function persistSession(session: Session, persist: boolean): void {
  const store = persist ? localStorage : sessionStorage

  clearStoredSession()
  try {
    store.setItem(SESSION_KEY, JSON.stringify(session))
  } catch {
    /* storage disabled — the session lasts for this page load only */
  }
}

function clearStoredSession(): void {
  for (const store of [sessionStorage, localStorage]) {
    try {
      store.removeItem(SESSION_KEY)
    } catch {
      /* nothing to clear */
    }
  }
}

function notify(): void {
  window.dispatchEvent(new Event('erp:session'))
}

export function onSessionChange(callback: () => void): () => void {
  window.addEventListener('erp:session', callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener('erp:session', callback)
    window.removeEventListener('storage', callback)
  }
}

/* ------------------------------------------------------------------ */
/* Validation helpers                                                   */
/* ------------------------------------------------------------------ */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(value: string): string | null {
  if (!value.trim()) return 'Email address is required.'
  if (!EMAIL_RE.test(value.trim())) return 'Enter a valid email address.'
  return null
}

export function validatePassword(value: string): string | null {
  if (!value) return 'Password is required.'
  // 8 is the API hash minimum for a new account; replacing a password later needs 12.
  if (value.length < 8) return 'Password must be at least 8 characters.'
  return null
}

/* ------------------------------------------------------------------ */
/* Sign in / out                                                        */
/* ------------------------------------------------------------------ */

/**
 * Signs in through the API and stores the token and session.
 *
 * Throws whatever the API rejected with (`Invalid email or password`, a network
 * failure, a validation error) so the form can show the real reason. Note that
 * the API deliberately returns the same message for a wrong password, an unknown
 * email and a disabled account.
 */
export async function signIn(email: string, password: string): Promise<Session> {
  const persist = rememberMeEnabled()

  const { data } = await request<LoginResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: { email: email.trim(), password },
  })

  // Token first: `getSession` refuses a session it cannot authenticate with.
  setAccessToken(data.accessToken, data.expiresIn, persist)

  const session: Session = {
    name: data.user.name,
    email: data.user.email,
    role: uiRoleForApiRole(data.user.role),
    mustChangePassword: data.user.mustChangePassword === true,
  }
  persistSession(session, persist)
  notify()

  return session
}

/**
 * Signs out: revokes the token server-side, then clears this browser.
 *
 * Order matters. The API needs the token that is still in storage to know which
 * account to revoke, and it revokes *every* token for that account — so signing
 * out here also ends the same user's other tabs and machines.
 *
 * Clearing happens even when the call fails. A network failure must not leave
 * someone signed in on a shared machine; the caller learns from `revoked` that
 * the server-side copy outlived the local one (it expires within 60 minutes).
 */
export async function signOut(): Promise<{ revoked: boolean }> {
  let revoked = false

  try {
    await request('/api/v1/auth/logout', { method: 'POST' })
    revoked = true
  } catch {
    // Offline, API down, or the token had already been revoked (401). Either way
    // the local session ends below.
  } finally {
    clearAccessToken()
    clearStoredSession()
    notify()
  }

  return { revoked }
}

/**
 * A 401 from the API means this browser's token is no longer accepted: it
 * expired, the account signed out elsewhere, a password was rotated, or the
 * account was disabled. The token itself is dropped by the API client; the UI
 * session is dropped here, once, so the shell sends the user to /login instead of
 * every page inventing its own handling.
 */
if (typeof window !== 'undefined') {
  window.addEventListener('erp:unauthorized', () => {
    clearStoredSession()
    notify()
  })
}

/**
 * Authenticated password change.
 *
 * Changing the password ends every other session for the account, including the
 * token that made the request, so the API returns a fresh token and this stores it
 * — otherwise the next click would 401 the user out of their own change.
 */
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const persist = rememberMeEnabled()

  const { data } = await request<LoginResponse>('/api/v1/auth/password/change', {
    method: 'POST',
    body: { currentPassword, newPassword },
  })

  setAccessToken(data.accessToken, data.expiresIn, persist)
  persistSession(
    {
      name: data.user.name,
      email: data.user.email,
      role: uiRoleForApiRole(data.user.role),
      // A successful change always lifts the first-login restriction: the new
      // password is 12+ characters, so it can never be the temporary one.
      mustChangePassword: false,
    },
    persist,
  )
  notify()
}

/** Requests an email-verified password reset without disclosing account existence. */
export async function requestPasswordReset(email: string): Promise<void> {
  await request('/api/v1/auth/password/reset', {
    method: 'POST',
    body: { email: email.trim() },
  })
}

/** Completes a reset using the short-lived token delivered to the account email. */
export async function completePasswordReset(token: string, newPassword: string): Promise<void> {
  await request('/api/v1/auth/password/reset/complete', {
    method: 'POST',
    body: { token, newPassword },
  })
}
