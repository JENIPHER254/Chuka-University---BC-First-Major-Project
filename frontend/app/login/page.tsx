'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

import { AuthBrand, AuthShell } from '@/components/auth-shell'
import {
  getSession,
  onSessionChange,
  setRememberMe,
  signIn,
  signOut,
  validateEmail,
} from '@/lib/auth'
import { apiErrorMessage } from '@/lib/api/client'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({})
  const [submitting, setSubmitting] = useState(false)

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
      const session = await signIn(email, password)
      if (session.role === 'Student') {
        await signOut()
        window.location.assign(studentPortalUrl())
        return
      }
      router.replace(nextPath())
    } catch (err) {
      setErrors({ form: apiErrorMessage(err) })
      setSubmitting(false)
    }
  }

  if (!checked) return <div className="auth-loading" />

  return (
    <AuthShell>
      <AuthBrand />
      <h1 className="auth-title">University Portal</h1>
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
          <Link className="muted" href={`${studentPortalUrl()}/forgot-password`}>Forgot your password?</Link>
        </div>

        <button type="submit" className="button primary auth-submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign In'}
        </button>
      </form>

      <p className="auth-alt">
        New to the portal? <Link href={`${studentPortalUrl()}/register`}>Student Application</Link>
      </p>
    </AuthShell>
  )
}

function studentPortalUrl() {
  return (process.env.NEXT_PUBLIC_STUDENT_PORTAL_URL ?? 'http://localhost:3002').replace(/\/+$/, '')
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
