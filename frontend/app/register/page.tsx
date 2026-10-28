'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Check, CheckCircle2, ClipboardCheck, Clock3, FileText, X } from 'lucide-react'

import { AuthBrand, AuthShell } from '@/components/auth-shell'
import { getSession, onSessionChange, validateEmail, validatePassword } from '@/lib/auth'

/**
 * Public student registration — guided, multi-step (UI prototype only).
 * Collects the same information as the staff-side "New Application" flow so
 * students never re-enter details. Submission is purely visual: it shows the
 * pending-confirmation screen and stores nothing.
 */

type FormValues = {
  // Account
  name: string; email: string; password: string; confirm: string
  // Personal information
  firstName: string; middleName: string; lastName: string; dob: string; gender: string; nationality: string; nationalId: string
  // Contact details
  phone: string; address: string
  // Programme selection
  program: string; intake: string; academicYear: string
  // Documents (UI-only)
  documents: string[]
}

const initial: FormValues = {
  name: '', email: '', password: '', confirm: '',
  firstName: '', middleName: '', lastName: '', dob: '', gender: '', nationality: '', nationalId: '',
  phone: '', address: '',
  program: '', intake: '', academicYear: '2026/27',
  documents: [],
}

const STEPS = [
  { title: 'Account', hint: 'Create your portal sign-in.' },
  { title: 'Personal', hint: 'Legal details as they appear on official documents.' },
  { title: 'Contact', hint: 'How the admissions office reaches you.' },
  { title: 'Programme', hint: 'Choose your course and intake.' },
  { title: 'Documents', hint: 'Supporting documents for verification.' },
  { title: 'Review', hint: 'Confirm everything before submitting.' },
] as const

export default function RegisterPage() {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [values, setValues] = useState<FormValues>(initial)
  const [errors, setErrors] = useState<Partial<Record<keyof FormValues, string>>>({})
  const [stepError, setStepError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState<{ name: string; email: string; program: string; intake: string } | null>(null)
  const [namePrefilled, setNamePrefilled] = useState(false)

  const [checked, setChecked] = useState(false)
  useEffect(() => {
    const go = () => {
      if (getSession()) router.replace('/')
      else setChecked(true)
    }
    go()
    return onSessionChange(go)
  }, [router])

  function set<K extends keyof FormValues>(field: K, value: FormValues[K]) {
    setValues((v) => ({ ...v, [field]: value }))
    setErrors((p) => ({ ...p, [field]: undefined }))
    setStepError(null)
  }

  // When the account name is first typed, split it into the personal-info
  // name fields so students don't re-enter it later. They can still adjust.
  function setName(value: string) {
    set('name', value)
    if (!namePrefilled && value.trim().length > 0) {
      const parts = value.trim().split(/\s+/)
      setValues((v) => ({
        ...v,
        name: value,
        firstName: parts[0] ?? '',
        middleName: parts.length >= 3 ? parts.slice(1, -1).join(' ') : '',
        lastName: parts.length >= 2 ? parts[parts.length - 1] : '',
      }))
      if (parts.length >= 2) setNamePrefilled(true)
    }
  }

  function validateStep(index: number): Partial<Record<keyof FormValues, string>> | null {
    const v = values
    if (index === 0) {
      return {
        name: v.name.trim().length < 2 ? 'Enter your full name.' : undefined,
        email: validateEmail(v.email) ?? undefined,
        password: validatePassword(v.password) ?? undefined,
        confirm: v.confirm !== v.password ? 'Passwords do not match.' : undefined,
      }
    }
    if (index === 1) {
      return {
        firstName: v.firstName.trim() ? undefined : 'Enter your first name.',
        lastName: v.lastName.trim() ? undefined : 'Enter your last name.',
        dob: v.dob ? undefined : 'Enter your date of birth.',
        gender: v.gender ? undefined : 'Select your gender.',
        nationality: v.nationality ? undefined : 'Select your nationality.',
        nationalId: v.nationalId.trim() ? undefined : 'Enter your national ID or passport number.',
      }
    }
    if (index === 2) {
      return {
        phone: v.phone.trim().length >= 9 ? undefined : 'Enter a valid phone number.',
        address: v.address.trim() ? undefined : 'Enter your residential address.',
      }
    }
    if (index === 3) {
      return {
        program: v.program ? undefined : 'Select a programme.',
        intake: v.intake ? undefined : 'Select an intake.',
        academicYear: v.academicYear ? undefined : 'Select the academic year.',
      }
    }
    return null
  }

  function goNext() {
    const found = validateStep(step)
    if (found) {
      setErrors(found)
      setStepError('Please complete the highlighted fields before continuing.')
      return
    }
    setErrors({})
    setStepError(null)
    setStep((s) => Math.min(s + 1, STEPS.length - 1))
  }

  function goBack() {
    setErrors({})
    setStepError(null)
    setStep((s) => Math.max(0, s - 1))
  }

  function handleSubmit() {
    // There is no public submission endpoint: `POST /api/v1/applications` requires an
    // Admissions Officer or Administrator token, and a self-service endpoint has not
    // been approved yet. Reporting "Application submitted" here would be a false
    // success, so the form says what is actually true instead.
    setStepError(
      'Application submission is not available yet — the API has no public application endpoint. Ask the admissions office to create the application, or sign in as staff to create it from the Applications screen.',
    )
  }

  const progress = useMemo(() => Math.round(((step + 1) / STEPS.length) * 100), [step])

  if (!checked) return <div className="auth-loading" />

  if (submitted) {
    return (
      <AuthShell>
        <AuthBrand />
        <div className="reg-confirmation">
          <div className="empty-icon pending-icon"><ClipboardCheck /></div>
          <h1 className="auth-title">Application submitted</h1>
          <p className="auth-subtitle" style={{ margin: '6px 0 0' }}>
            Thanks, {submitted.name.split(' ')[0]} — your registration is <strong>pending administrator approval</strong>.
          </p>
          <div className="status-banner pending standalone">
            <Clock3 />
            <div>
              <strong>Pending approval</strong>
              <p>
                {submitted.program} · {submitted.intake} intake. The Chuka University admissions office will review your details.
                You will be able to sign in and register for units once an administrator approves your account.
              </p>
            </div>
          </div>
          <Link href="/login" className="button primary auth-submit">Back to Sign In</Link>
        </div>
      </AuthShell>
    )
  }

  const readOnly = step === STEPS.length - 1 // review step: no edits, view only
  const disabled = readOnly

  return (
    <AuthShell wide>
      <AuthBrand />
      <h1 className="auth-title">Student Application</h1>
      <p className="auth-subtitle">Apply for admission to Chuka University — one guided form, no duplicate entry after sign-in.</p>

      {/* ---------------- Step indicator ---------------- */}
      <div className="wizard-progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
        <div className="wizard-progress-fill" style={{ width: `${progress}%` }} />
      </div>
      <ol className="wizard-steps">
        {STEPS.map((s, i) => (
          <li key={s.title} className={i < step ? 'done' : i === step ? 'current' : ''}>
            <span className="wizard-step-dot">{i < step ? <Check /> : i + 1}</span>
            <span className="wizard-step-title">{s.title}</span>
          </li>
        ))}
      </ol>

      {stepError && <div className="form-error-banner" role="alert">{stepError}</div>}

      {/* ---------------- Step 1 · Account ---------------- */}
      {step === 0 && (
        <section className="wizard-panel">
          <h3>Create your account</h3>
          <p className="muted">Your portal sign-in. The email also identifies you to the admissions office.</p>
          <div className="form-grid two">
            <label className="form-field">Full Name *
              <input value={values.name} onChange={(e) => setName(e.target.value)} className={errors.name ? 'invalid' : ''} placeholder="e.g. Amina Wanjiku Mumo" autoComplete="name" />
              {errors.name && <span className="field-error">{errors.name}</span>}
            </label>
            <label className="form-field">Email Address *
              <input type="email" value={values.email} onChange={(e) => set('email', e.target.value)} className={errors.email ? 'invalid' : ''} placeholder="you@chuka.ac.ke" autoComplete="email" />
              {errors.email && <span className="field-error">{errors.email}</span>}
            </label>
            <label className="form-field">Password *
              <input type="password" value={values.password} onChange={(e) => set('password', e.target.value)} className={errors.password ? 'invalid' : ''} placeholder="At least 6 characters" autoComplete="new-password" />
              {errors.password && <span className="field-error">{errors.password}</span>}
            </label>
            <label className="form-field">Confirm Password *
              <input type="password" value={values.confirm} onChange={(e) => set('confirm', e.target.value)} className={errors.confirm ? 'invalid' : ''} placeholder="Repeat password" autoComplete="new-password" />
              {errors.confirm && <span className="field-error">{errors.confirm}</span>}
            </label>
          </div>
        </section>
      )}

      {/* ---------------- Step 2 · Personal information ---------------- */}
      {step === 1 && (
        <section className="wizard-panel">
          <h3>Personal information</h3>
          <p className="muted">Prefilled from your account name — correct the split if needed.</p>
          <div className="form-grid three">
            <label className="form-field">First name *
              <input value={values.firstName} onChange={(e) => set('firstName', e.target.value)} className={errors.firstName ? 'invalid' : ''} placeholder="Enter first name" />
              {errors.firstName && <span className="field-error">{errors.firstName}</span>}
            </label>
            <label className="form-field">Middle name
              <input value={values.middleName} onChange={(e) => set('middleName', e.target.value)} placeholder="Enter middle name" />
            </label>
            <label className="form-field">Last name *
              <input value={values.lastName} onChange={(e) => set('lastName', e.target.value)} className={errors.lastName ? 'invalid' : ''} placeholder="Enter last name" />
              {errors.lastName && <span className="field-error">{errors.lastName}</span>}
            </label>
            <label className="form-field">Date of birth *
              <input type="date" value={values.dob} onChange={(e) => set('dob', e.target.value)} className={errors.dob ? 'invalid' : ''} />
              {errors.dob && <span className="field-error">{errors.dob}</span>}
            </label>
            <label className="form-field">Gender *
              <select value={values.gender} onChange={(e) => set('gender', e.target.value)} className={errors.gender ? 'invalid' : ''}>
                <option value="">Select gender</option><option>Female</option><option>Male</option>
              </select>
              {errors.gender && <span className="field-error">{errors.gender}</span>}
            </label>
            <label className="form-field">Nationality *
              <select value={values.nationality} onChange={(e) => set('nationality', e.target.value)} className={errors.nationality ? 'invalid' : ''}>
                <option value="">Select nationality</option><option>Kenyan</option><option>Ugandan</option><option>Tanzanian</option>
              </select>
              {errors.nationality && <span className="field-error">{errors.nationality}</span>}
            </label>
            <label className="form-field wide">National ID / Passport *
              <input value={values.nationalId} onChange={(e) => set('nationalId', e.target.value)} className={errors.nationalId ? 'invalid' : ''} placeholder="Enter ID number" />
              {errors.nationalId && <span className="field-error">{errors.nationalId}</span>}
            </label>
          </div>
        </section>
      )}

      {/* ---------------- Step 3 · Contact details ---------------- */}
      {step === 2 && (
        <section className="wizard-panel">
          <h3>Contact details</h3>
          <p className="muted">The account email is reused here — no need to type it again.</p>
          <div className="form-grid two">
            <label className="form-field">Email address (account email)
              <input value={values.email} readOnly disabled />
            </label>
            <label className="form-field">Phone number *
              <input value={values.phone} onChange={(e) => set('phone', e.target.value)} className={errors.phone ? 'invalid' : ''} placeholder="+254 700 000 000" autoComplete="tel" />
              {errors.phone && <span className="field-error">{errors.phone}</span>}
            </label>
            <label className="form-field wide">Physical address *
              <textarea value={values.address} onChange={(e) => set('address', e.target.value)} className={errors.address ? 'invalid' : ''} rows={3} placeholder="Enter residential address" />
              {errors.address && <span className="field-error">{errors.address}</span>}
            </label>
          </div>
        </section>
      )}

      {/* ---------------- Step 4 · Programme selection ---------------- */}
      {step === 3 && (
        <section className="wizard-panel">
          <h3>Programme selection</h3>
          <p className="muted">Pick the programme and intake you are applying for.</p>
          <div className="form-grid three">
            <label className="form-field">Programme *
              <select value={values.program} onChange={(e) => set('program', e.target.value)} className={errors.program ? 'invalid' : ''}>
                <option value="">Select a programme</option>
                <option>BSc. Computer Science</option><option>BCom. Finance</option><option>BSc. Agriculture</option><option>BSc. Nursing</option><option>LLB. Law</option>
              </select>
              {errors.program && <span className="field-error">{errors.program}</span>}
            </label>
            <label className="form-field">Intake *
              <select value={values.intake} onChange={(e) => set('intake', e.target.value)} className={errors.intake ? 'invalid' : ''}>
                <option value="">Select intake</option><option>September 2026</option><option>January 2027</option>
              </select>
              {errors.intake && <span className="field-error">{errors.intake}</span>}
            </label>
            <label className="form-field">Academic year *
              <select value={values.academicYear} onChange={(e) => set('academicYear', e.target.value)} className={errors.academicYear ? 'invalid' : ''}>
                <option value="">Select year</option><option>2026/27</option>
              </select>
              {errors.academicYear && <span className="field-error">{errors.academicYear}</span>}
            </label>
          </div>
        </section>
      )}

      {/* ---------------- Step 5 · Supporting documents ---------------- */}
      {step === 4 && (
        <section className="wizard-panel">
          <h3>Supporting documents</h3>
          <p className="muted">Upload clear PDF or image copies. Maximum file size is 5MB per document.</p>
          <div className="upload-box"><FileText /><strong>Drop files here or <span>browse</span></strong><small>National ID, academic certificates and passport photo</small></div>
          <p className="muted">Documents are not required to complete this step — you can continue and verify them later.</p>
        </section>
      )}

      {/* ---------------- Step 6 · Review & submit ---------------- */}
      {step === 5 && (
        <section className="wizard-panel">
          <h3>Review your application</h3>
          <p className="muted">Verify your details before submitting. Use Back to make corrections.</p>
          {[
            { title: 'Account', edit: 0, rows: [['Full name', values.name], ['Email address', values.email]] },
            { title: 'Personal information', edit: 1, rows: [['First name', values.firstName], ['Middle name', values.middleName], ['Last name', values.lastName], ['Date of birth', values.dob], ['Gender', values.gender], ['Nationality', values.nationality], ['National ID / Passport', values.nationalId]] },
            { title: 'Contact details', edit: 2, rows: [['Email address', values.email], ['Phone number', values.phone], ['Physical address', values.address]] },
            { title: 'Programme selection', edit: 3, rows: [['Programme', values.program], ['Intake', values.intake], ['Academic year', values.academicYear]] },
          ].map((group) => (
            <div className="review-group" key={group.title}>
              <div className="review-group-head"><strong>{group.title}</strong><button type="button" className="link-button" onClick={() => setStep(group.edit)} /></div>
              <div className="detail-list review-list">
                {group.rows.map(([k, val]) => (
                  <div key={k}><span>{k}</span><strong>{val || <em className="review-empty">Not provided</em>}</strong></div>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* ---------------- Navigation ---------------- */}
      <div className="wizard-nav">
        <button type="button" className="button outline" onClick={goBack} disabled={step === 0}>Back</button>
        {step < STEPS.length - 1 ? (
          <button type="button" className="button primary" onClick={goNext}>Next</button>
        ) : (
          <button type="button" className="button primary" onClick={handleSubmit} disabled={submitting}>
            {submitting ? 'Submitting…' : (<><CheckCircle2 /> Submit registration</>)}
          </button>
        )}
      </div>

      <p className="auth-alt">
        Already registered? <Link href="/login">Sign in</Link>
      </p>
    </AuthShell>
  )
}
