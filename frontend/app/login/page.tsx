'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle2, X } from 'lucide-react'

import { AuthBrand, AuthShell } from '@/components/auth-shell'
import {
  getSession,
  onSessionChange,
  resetPassword,
  setRememberMe,
  signIn,
  validateEmail,
} from '@/lib/auth'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({})
  const [submitting, setSubmitting] = useState(false)

  const [resetOpen, setResetOpen] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [resetNewPassword, setResetNewPassword] = useState('')
  const [resetConfirm, setResetConfirm] = useState('')
  const [resetError, setResetError] = useState<string | null>(null)
  const [resetSent, setResetSent] = useState(false)
  const [resetSending, setResetSending] = useState(false)

  // Already signed in? Go straight to the workspace.
  const [checked, setChecked] = useState(false)
  useEffect(() => {
    setRemember(getRememberInitialState)
    const go = () => {
      if (getSession()) router.replace(nextPath())
      else setChecked(true)
    }
    go()
    const un = onSessionChange(go)
    setChecked(true)
    return un
  }, [router])

  // Credentials are verified by the API; the browser never decides who may enter.
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    const emailError = validateEmail(email)
    if (emailError || !password) {
      // The password is only required non-empty: rejecting a short one here would
      // tell an attacker something about the stored value.
      setErrors({ email: emailError ?? undefined, password: password ? undefined : 'Password is required.' })
      return
    }

    setSubmitting(true)
    try {
      await signIn(email, password)
      router.replace(nextPath())
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Sign in failed. Please try again.' })
      setSubmitting(false)
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault()

    const emailError = validateEmail(resetEmail)
    if (emailError) return setResetError(emailError)
    if (resetNewPassword.length < 12) return setResetError('The new password must be at least 12 characters.')
    if (resetNewPassword !== resetConfirm) return setResetError('The two passwords do not match.')

    setResetSending(true)
    try {
      await resetPassword(resetEmail, resetNewPassword)
      setResetSent(true)
      setResetNewPassword('')
      setResetConfirm('')
    } catch (err) {
      // The API deliberately gives the same answer for an unknown account, so this
      // is a real failure (validation, rate limit or Business Central), not a hint
      // about whether the address is registered.
      setResetError(err instanceof Error ? err.message : 'The password could not be reset.')
    } finally {
      setResetSending(false)
    }
  }

  if (!checked) return <div className="auth-loading" />

  return (
    <AuthShell>
      <AuthBrand />
      <h1 className="auth-title">Admissions Portal</h1>
      <p className="auth-subtitle">
        Sign in to manage applications, approvals, student registration and fee records for Chuka University.
      </p>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {errors.form && (
          <div className="form-error-banner" role="alert">{errors.form}</div>
        )}

        <label className="field">
          <span className="field-label">Email Address</span>
          <input
            type="email"
            value={email}
            onChange={(e) => { setEmail(e.target.value); setErrors((p) => ({ ...p, email: undefined, form: undefined })) }}
            className={errors.email ? 'invalid' : ''}
            aria-invalid={!!errors.email}
            placeholder="you@university.edu"
            autoComplete="email"
          />
          {errors.email && <span className="field-error">{errors.email}</span>}
        </label>

        <label className="field">
          <span className="field-label">Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setErrors((p) => ({ ...p, password: undefined, form: undefined })) }}
            className={errors.password ? 'invalid' : ''}
            aria-invalid={!!errors.password}
            placeholder="••••••••"
            autoComplete="current-password"
          />
          {errors.password && <span className="field-error">{errors.password}</span>}
        </label>

        <div className="auth-row">
          <label className="checkbox">
            <input type="checkbox" checked={remember} onChange={(e) => { setRemember(e.target.checked); setRememberMe(e.target.checked) }} />
            Remember me
          </label>
          <button type="button" className="auth-link" onClick={() => { setResetOpen(true); setResetSent(false); setResetError(null); setResetNewPassword(''); setResetConfirm('') }}>
            Forgot password?
          </button>
        </div>

        <button type="submit" className="button primary auth-submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign In'}
        </button>
      </form>

      <p className="auth-alt">
        New to the portal? <Link href="/register">Create account</Link>
      </p>

      {resetOpen && (
        <div className="modal-backdrop" onClick={() => setResetOpen(false)}>
          <div className="modal-card" role="dialog" aria-modal="true" aria-label="Reset password" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setResetOpen(false)} aria-label="Close">
              <X />
            </button>
            <h2>Reset Password</h2>
            {resetSent ? (
              <div className="form-success-banner" role="status">
                <CheckCircle2 /> If that account exists, its password has been reset. Sign in with the new password.
              </div>
            ) : (
              <>
                <p>
                  Set a new password for your account. If the account exists it is updated in
                  Business Central and every other session for it is signed out.
                </p>
                <form className="auth-form" onSubmit={handleReset} noValidate>
                  <label className="field">
                    <span className="field-label">Email Address</span>
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => { setResetEmail(e.target.value); setResetError(null) }}
                      className={resetError ? 'invalid' : ''}
                      placeholder="you@chuka.ac.ke"
                      autoComplete="email"
                      aria-invalid={!!resetError}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">New Password</span>
                    <input
                      type="password"
                      value={resetNewPassword}
                      onChange={(e) => { setResetNewPassword(e.target.value); setResetError(null) }}
                      className={resetError ? 'invalid' : ''}
                      placeholder="At least 12 characters"
                      autoComplete="new-password"
                      aria-invalid={!!resetError}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Confirm New Password</span>
                    <input
                      type="password"
                      value={resetConfirm}
                      onChange={(e) => { setResetConfirm(e.target.value); setResetError(null) }}
                      className={resetError ? 'invalid' : ''}
                      placeholder="Repeat the new password"
                      autoComplete="new-password"
                      aria-invalid={!!resetError}
                    />
                  </label>
                  {resetError && <span className="field-error">{resetError}</span>}
                  <button type="submit" className="button primary" disabled={resetSending}>
                    {resetSending ? 'Resetting…' : 'Reset Password'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </AuthShell>
  )
}

function getRememberInitialState() {
  try { return localStorage.getItem('erp.remember') === 'true' } catch { return false }
}

/**
 * Where to go after signing in: the `?next=` path set by a protected page, or the
 * dashboard.
 *
 * Only same-origin absolute paths are accepted. `//evil.example` and absolute URLs
 * are rejected, so a crafted link cannot turn the login page into an open
 * redirect, and `/login` itself is excluded to avoid a loop.
 */
function nextPath(): string {
  if (typeof window === 'undefined') return '/'

  const next = new URLSearchParams(window.location.search).get('next')
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/login')) return '/'

  return next
}
