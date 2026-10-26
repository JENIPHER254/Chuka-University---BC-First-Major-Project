'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

import { AuthBrand, AuthShell } from '@/components/auth-shell'
import { getSession, onSessionChange, signUp, validateEmail, validatePassword } from '@/lib/auth'

const roles = ['Registrar', 'Admissions Officer', 'Finance Officer', 'Department Head', 'System Administrator']

export default function RegisterPage() {
  const router = useRouter()
  const [values, setValues] = useState({ name: '', email: '', password: '', confirm: '', role: '' })
  const [errors, setErrors] = useState<Partial<Record<keyof typeof values | 'form', string>>>({})
  const [submitting, setSubmitting] = useState(false)

  const [checked, setChecked] = useState(false)
  useEffect(() => {
    const go = () => {
      if (getSession()) router.replace('/')
      else setChecked(true)
    }
    go()
    return onSessionChange(go)
  }, [router])

  function set(field: keyof typeof values, value: string) {
    setValues((v) => ({ ...v, [field]: value }))
    setErrors((p) => ({ ...p, [field]: undefined, form: undefined }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const next: typeof errors = {
      name: values.name.trim().length < 2 ? 'Enter your full name.' : undefined,
      email: validateEmail(values.email) ?? undefined,
      role: values.role ? undefined : 'Select your role.',
      password: validatePassword(values.password) ?? undefined,
      confirm: values.confirm !== values.password ? 'Passwords do not match.' : undefined,
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    setSubmitting(true)
    try {
      await signUp({ name: values.name.trim(), email: values.email, password: values.password, role: values.role })
      router.replace('/')
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Registration failed. Please try again.' })
      setSubmitting(false)
    }
  }

  if (!checked) return <div className="auth-loading" />

  return (
    <AuthShell>
      <AuthBrand />
      <h1 className="auth-title">Create Account</h1>
      <p className="auth-subtitle">Quick registration — set up your portal access in one step.</p>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {errors.form && (
          <div className="form-error-banner" role="alert">{errors.form}</div>
        )}

        <label className="field">
          <span className="field-label">Full Name <i>*</i></span>
          <input
            value={values.name}
            onChange={(e) => set('name', e.target.value)}
            className={errors.name ? 'invalid' : ''}
            aria-invalid={!!errors.name}
            placeholder="e.g. Amina Wanjiku"
            autoComplete="name"
          />
          {errors.name && <span className="field-error">{errors.name}</span>}
        </label>

        <label className="field">
          <span className="field-label">Email Address <i>*</i></span>
          <input
            type="email"
            value={values.email}
            onChange={(e) => set('email', e.target.value)}
            className={errors.email ? 'invalid' : ''}
            aria-invalid={!!errors.email}
            placeholder="you@university.edu"
            autoComplete="email"
          />
          {errors.email && <span className="field-error">{errors.email}</span>}
        </label>

        <label className="field">
          <span className="field-label">Select Your Role <i>*</i></span>
          <select value={values.role} onChange={(e) => set('role', e.target.value)} className={errors.role ? 'invalid' : ''} aria-invalid={!!errors.role}>
            <option value="">Select Role</option>
            {roles.map((r) => <option key={r}>{r}</option>)}
          </select>
          {errors.role && <span className="field-error">{errors.role}</span>}
        </label>

        <div className="field">
          <span className="field-label">Password <i>*</i></span>
          <input
            type="password"
            value={values.password}
            onChange={(e) => set('password', e.target.value)}
            className={errors.password ? 'invalid' : ''}
            aria-invalid={!!errors.password}
            placeholder="At least 6 characters"
            autoComplete="new-password"
          />
          {errors.password && <span className="field-error">{errors.password}</span>}
        </div>

        <div className="field">
          <span className="field-label">Confirm Password <i>*</i></span>
          <input
            type="password"
            value={values.confirm}
            onChange={(e) => set('confirm', e.target.value)}
            className={errors.confirm ? 'invalid' : ''}
            aria-invalid={!!errors.confirm}
            placeholder="Repeat password"
            autoComplete="new-password"
          />
          {errors.confirm && <span className="field-error">{errors.confirm}</span>}
        </div>

        <button type="submit" className="button primary auth-submit" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create Account'}
        </button>
      </form>

      <p className="auth-alt">
        Already registered? <Link href="/login">Sign in</Link>
      </p>
    </AuthShell>
  )
}
