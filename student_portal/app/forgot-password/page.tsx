'use client'

import { useState } from 'react'
import Link from 'next/link'

import { AuthBrand, AuthShell } from '../../../frontend/components/auth-shell'
import { requestPasswordReset, validateEmail } from '../../../frontend/lib/auth'
import { apiErrorMessage } from '../../../frontend/lib/api/client'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const emailError = validateEmail(email)
    if (emailError) {
      setError(emailError)
      return
    }

    setError('')
    setSubmitting(true)
    try {
      await requestPasswordReset(email)
      setSubmitted(true)
    } catch (requestError) {
      setError(apiErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell>
      <AuthBrand />
      <h1 className="auth-title">Forgot password?</h1>
      <p className="auth-subtitle">
        Enter the email address linked to your portal account and we will send a secure reset link.
      </p>

      {submitted ? (
        <div className="recovery-success-banner" role="status">
          If an active account matches that email, a password reset link has been sent. Check your inbox.
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {error && <div className="form-error-banner" role="alert">{error}</div>}
          <label className="field">
            <span className="field-label">Email Address</span>
            <input
              type="email"
              value={email}
              onChange={(event) => { setEmail(event.target.value); setError('') }}
              className={error ? 'invalid' : ''}
              aria-invalid={!!error}
              autoComplete="email"
              required
            />
          </label>
          <button type="submit" className="button primary auth-submit" disabled={submitting}>
            {submitting ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}

      <p className="auth-alt"><Link href="/login">Back to sign in</Link></p>
    </AuthShell>
  )
}
