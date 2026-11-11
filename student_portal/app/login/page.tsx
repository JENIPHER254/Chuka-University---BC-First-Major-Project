'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

import { AuthBrand, AuthShell } from '../../../frontend/components/auth-shell'
import { getSession, onSessionChange, setRememberMe, signIn, signOut, validateEmail } from '../../../frontend/lib/auth'
import { apiErrorMessage } from '../../../frontend/lib/api/client'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({})
  const [submitting, setSubmitting] = useState(false)
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    setRemember(getRememberInitialState())
    const go = () => {
      const session = getSession()
      if (session?.role === 'Student') router.replace(nextPath())
      else {
        if (session) {
          setErrors({ form: 'This account is not a student account. Use the staff frontend to sign in.' })
          void signOut()
        }
        setChecked(true)
      }
    }
    go()
    const unsubscribe = onSessionChange(go)
    return unsubscribe
  }, [router])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const emailError = validateEmail(email)
    if (emailError || !password) {
      setErrors({ email: emailError ?? undefined, password: password ? undefined : 'Password is required.' })
      return
    }

    setSubmitting(true)
    try {
      const session = await signIn(email, password)
      if (session.role !== 'Student') {
        await signOut()
        setErrors({ form: 'This account is not a student account. Use the staff frontend to sign in.' })
        setSubmitting(false)
        return
      }
      router.replace(nextPath())
    } catch (error) {
      setErrors({ form: apiErrorMessage(error) })
      setSubmitting(false)
    }
  }

  if (!checked) return <div className="auth-loading" />

  return (
    <AuthShell>
      <AuthBrand />
      <h1 className="auth-title">Student Portal</h1>
      <p className="auth-subtitle">
        Sign in to manage your application, registration and fee information for Chuka University.
      </p>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {errors.form && <div className="form-error-banner" role="alert">{errors.form}</div>}
        <label className="field">
          <span className="field-label">Email Address</span>
          <input
            type="email"
            value={email}
            onChange={(event) => { setEmail(event.target.value); setErrors((previous) => ({ ...previous, email: undefined, form: undefined })) }}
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
            onChange={(event) => { setPassword(event.target.value); setErrors((previous) => ({ ...previous, password: undefined, form: undefined })) }}
            className={errors.password ? 'invalid' : ''}
            aria-invalid={!!errors.password}
            placeholder="••••••••"
            autoComplete="current-password"
          />
          {errors.password && <span className="field-error">{errors.password}</span>}
        </label>
        <div className="auth-row">
          <label className="checkbox">
            <input type="checkbox" checked={remember} onChange={(event) => { setRemember(event.target.checked); setRememberMe(event.target.checked) }} />
            Remember me
          </label>
          <Link className="muted" href="/forgot-password">Forgot your password?</Link>
        </div>
        <button type="submit" className="button primary auth-submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Access Student Portal'}
        </button>
      </form>

      <p className="auth-alt">
        New to the portal? <Link href="/register">Student Application</Link>
      </p>
    </AuthShell>
  )
}

function getRememberInitialState() {
  try { return localStorage.getItem('erp.remember') === 'true' } catch { return false }
}

function nextPath(): string {
  if (typeof window === 'undefined') return '/'
  const next = new URLSearchParams(window.location.search).get('next')
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/login')) return '/'
  return next
}
