'use client'

/**
 * UI-only session layer for the frontend prototype.
 *
 * There is NO real authentication and NO registration persistence here:
 * sign-in opens a local session so the role dashboards are reachable, and
 * everything else is plain in-memory UI state. When the backend is ready,
 * replace these bodies with API calls — the pages only talk to this module.
 */

const SESSION_KEY = 'erp.session'
const REMEMBER_KEY = 'erp.remember'

export type Session = {
  name: string
  email: string
  role: string
}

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
  if (value.length < 6) return 'Password must be at least 6 characters.'
  return null
}

/* ------------------------------------------------------------------ */
/* DEMO sign-in (UI only — any password works)                           */
/* The email prefix picks which dashboard opens:                          */
/*   admin… → Administrator, admissions… → Admissions Officer,            */
/*   registrar… → Registrar,  finance… → Finance Officer,                 */
/*   lecturer… → Lecturer,    student… → Student,                         */
/*   vc… → Vice-Chancellor,   hod… → Head of Department,                  */
/*   dean… → Dean.                                                       */
/* ------------------------------------------------------------------ */

const DEMO_ROLE_BY_EMAIL: [RegExp, string][] = [
  [/vc|chancellor/i, 'Vice-Chancellor'],
  [/hod|department/i, 'Head of Department'],
  [/dean/i, 'Dean'],
  [/admission/i, 'Admissions Officer'],
  [/registrar/i, 'Registrar'],
  [/finance/i, 'Finance Officer'],
  [/lecturer/i, 'Lecturer'],
  [/student/i, 'Student'],
  [/admin/i, 'System Administrator'],
]

export async function signIn(email: string, password: string): Promise<Session> {
  await new Promise((r) => setTimeout(r, 250))
  const clean = email.trim()
  const name = clean
    ? clean.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Demo User'
  const role = DEMO_ROLE_BY_EMAIL.find(([pattern]) => pattern.test(clean))?.[1] ?? 'System Administrator'
  const session: Session = { name: (name || 'Demo User').trim(), email: clean || 'admin@chuka.ac.ke', role }
  setSession(session)
  return session
}

export async function signOut(): Promise<void> {
  await new Promise((r) => setTimeout(r, 150))
  sessionStorage.removeItem(SESSION_KEY)
  localStorage.removeItem(SESSION_KEY)
  setSession(null)
}

/** Provides the reset dialog UI. Returns true when the request completes. */
export async function requestPasswordReset(email: string): Promise<boolean> {
  await new Promise((r) => setTimeout(r, 350))
  // When the backend exists this should POST /api/auth/reset-password.
  return true
}
