'use client'

/**
 * Frontend-first authentication layer.
 *
 * All persistence happens here so the app never touches storage directly.
 * When the real backend is ready, replace each function's implementation
 * with an API call (e.g. fetch('/api/auth/login')) — the rest of the app
 * keeps working because every page only talks to these functions.
 */

const SESSION_KEY = 'erp.session'
const USERS_KEY = 'erp.users'
const REMEMBER_KEY = 'erp.remember'

export type Session = {
  name: string
  email: string
  role: string
}

type StoredUser = Session & { password: string }

/* ------------------------------------------------------------------ */
/* Session access                                                       */
/* ------------------------------------------------------------------ */

export function getSession(): Session | null {
  if (typeof window === 'undefined') return null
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

function setSession(session: Session | null) {
  if (session) {
    const store = rememberMeEnabled() ? localStorage : sessionStorage
    store.setItem(SESSION_KEY, JSON.stringify(session))
  }
  window.dispatchEvent(new Event('erp:session'))
}

export function rememberMeEnabled(): boolean {
  return typeof window !== 'undefined' && localStorage.getItem(REMEMBER_KEY) === 'true'
}

export function setRememberMe(enabled: boolean) {
  localStorage.setItem(REMEMBER_KEY, String(enabled))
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
/* Local account store (placeholder for the backend's user table)       */
/* ------------------------------------------------------------------ */

function readUsers(): StoredUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY)
    return raw ? (JSON.parse(raw) as StoredUser[]) : []
  } catch {
    return []
  }
}

function writeUsers(users: StoredUser[]) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users))
}

/* ------------------------------------------------------------------ */
/* Validation helpers                                                    */
/* ------------------------------------------------------------------ */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(value: string): string | null {
  if (!value.trim()) return 'Email address is required.'
  if (!EMAIL_RE.test(value.trim())) return 'Enter a valid email address.'
  return null
}

export function validatePassword(value: string): string | null {
  if (!value) return 'Password is required.'
  if (value.length < 6) return 'Password must be at least 6 characters.'
  return null
}

/* ------------------------------------------------------------------ */
/* Actions (swap bodies with fetch() calls when the backend exists)     */
/* ------------------------------------------------------------------ */

/**
 * TEMPORARY DEV-MODE SIGN-IN (UI-only flow).
 *
 * Accepts any credentials entered on the login form and opens a session —
 * no validation against stored accounts. When the real authentication API
 * is ready, restore this body to validate credentials and return a session
 * from the backend.
 */
export async function signIn(email: string, password: string): Promise<Session> {
  await new Promise((r) => setTimeout(r, 250))
  const clean = email.trim().toLowerCase()
  const account = readUsers().find((u) => u.email === clean)
  const name = account?.name ?? (clean
    ? clean.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Demo User')
  const session: Session = { name: name || 'Demo User', email: clean || 'demo.user@university.edu', role: account?.role ?? 'Administrator' }
  setSession(session)
  return session
}

export async function signUp(input: { name: string; email: string; password: string; role: string }): Promise<Session> {
  await new Promise((r) => setTimeout(r, 350))
  const email = input.email.trim().toLowerCase()
  if (readUsers().some((u) => u.email === email)) throw new Error('An account with this email already exists.')
  const user: StoredUser = { ...input, email }
  writeUsers([...readUsers(), user])
  const session: Session = { name: user.name, email: user.email, role: user.role }
  setSession(session)
  return session
}

export async function signOut(): Promise<void> {
  await new Promise((r) => setTimeout(r, 150))
  sessionStorage.removeItem(SESSION_KEY)
  localStorage.removeItem(SESSION_KEY)
  setSession(null)
}

/** Sends account reset instructions. Returns true once accepted. */
export async function requestPasswordReset(email: string): Promise<boolean> {
  await new Promise((r) => setTimeout(r, 350))
  // When the backend exists this should POST /api/auth/reset-password.
  const known = readUsers().some((u) => u.email === email.trim().toLowerCase())
  return known || true
}
