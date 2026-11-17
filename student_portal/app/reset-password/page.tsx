'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'

import { AuthBrand, AuthShell } from '../../../frontend/components/auth-shell'
import { completePasswordReset } from '../../../frontend/lib/auth'
import { apiErrorMessage } from '../../../frontend/lib/api/client'

export default function ResetPasswordPage() {
  const [token, setToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [complete, setComplete] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [checked, setChecked] = useState(false)
  // React StrictMode runs effects twice in development. Stripping the fragment on
  // the first run left the second run with an empty hash, so a perfectly valid
  // emailed link rendered "missing or invalid". Read it once, remember it, then
  // clear the address bar.
  const readToken = useRef<string | null>(null)

  useEffect(() => {
    if (readToken.current === null) {
      readToken.current = new URLSearchParams(window.location.hash.slice(1)).get('token') ?? ''
      window.history.replaceState(null, '', window.location.pathname)
    }
    setToken(readToken.current)
    setChecked(true)
  }, [])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (newPassword.length < 12) {
      setError('Your password must be at least 12 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    setError('')
    setSubmitting(true)
    try {
      await completePasswordReset(token, newPassword)
      setComplete(true)
    } catch (requestError) {
      setError(apiErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell>
      <AuthBrand />
      <h1 className="auth-title">Set your password</h1>
      <p className="auth-subtitle">Choose a password for your Chuka University portal account.</p>

      {!checked ? <div className="auth-loading" /> : complete ? (
        <div className="recovery-success-banner" role="status">
          Your password has been reset. <Link href="/login">Sign in with your new password.</Link>
        </div>
      ) : !token ? (
        <div className="form-error-banner" role="alert">
          This reset link is missing or invalid. Request a new link from the <Link href="/forgot-password">forgot password page</Link>.
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {error && <div className="form-error-banner" role="alert">{error}</div>}
          <label className="field">
            <span className="field-label">Password</span>
            <input
              type="password"
              value={newPassword}
              onChange={(event) => { setNewPassword(event.target.value); setError('') }}
              autoComplete="new-password"
              minLength={12}
              required
            />
          </label>
          <label className="field">
            <span className="field-label">Confirm New Password</span>
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => { setConfirmPassword(event.target.value); setError('') }}
              autoComplete="new-password"
              minLength={12}
              required
            />
          </label>
          <button type="submit" className="button primary auth-submit" disabled={submitting}>
            {submitting ? 'Resetting…' : 'Set new password'}
          </button>
        </form>
      )}

      <p className="auth-alt"><Link href="/login">Back to sign in</Link></p>
    </AuthShell>
  )
}
