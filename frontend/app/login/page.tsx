'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle2, X } from 'lucide-react'

import { AuthBrand, AuthShell } from '@/components/auth-shell'
import {
  getSession,
  onSessionChange,
  requestPasswordReset,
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
  const [resetError, setResetError] = useState<string | null>(null)
  const [resetSent, setResetSent] = useState(false)
  const [resetSending, setResetSending] = useState(false)

  // Already signed in? Go straight to the workspace.
  const [checked, setChecked] = useState(false)
  useEffect(() => {
    setRemember(getRememberInitialState)
    const go = () => {
      if (getSession()) router.replace('/')
      else setChecked(true)
    }
    go()
    const un = onSessionChange(go)
    setChecked(true)
    return un
  }, [router])

  // Temporary UI-only flow: any entered details go straight to the dashboard.
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      await signIn(email, password)
      router.replace('/')
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Sign in failed. Please try again.' })
      setSubmitting(false)
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault()
    const error = validateEmail(resetEmail)
    setResetError(error)
    if (error) return
    setResetSending(true)
    await requestPasswordReset(resetEmail)
    setResetSending(false)
    setResetSent(true)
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
          <button type="button" className="auth-link" onClick={() => { setResetOpen(true); setResetSent(false); setResetError(null) }}>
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
                <CheckCircle2 /> Reset instructions sent. Check your inbox — the link is valid for 30&nbsp;minutes.
              </div>
            ) : (
              <>
                <p>Enter your email to receive password reset instructions.</p>
                <form className="auth-form" onSubmit={handleReset} noValidate>
                  <label className="field">
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => { setResetEmail(e.target.value); setResetError(null) }}
                      className={resetError ? 'invalid' : ''}
                      placeholder="you@company.com"
                      aria-invalid={!!resetError}
                    />
                    {resetError && <span className="field-error">{resetError}</span>}
                  </label>
                  <button type="submit" className="button primary" disabled={resetSending}>
                    {resetSending ? 'Sending…' : 'Send Reset Link'}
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
