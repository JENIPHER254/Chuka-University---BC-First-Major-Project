'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle2, Clock3, FileText } from 'lucide-react'

import { AuthBrand, AuthShell } from '@/components/auth-shell'
import { getSession, onSessionChange, validateEmail, validatePassword } from '@/lib/auth'
import { api, type PublicApplicationResult } from '@/lib/api/endpoints'
import { apiErrorMessage } from '@/lib/api/client'
import { useApi } from '@/lib/api/hooks'

/**
 * Public student registration.
 *
 * The form is the existing guided flow without the progress bar: Previous and Next
 * move between steps, and Submit on the final step sends the completed application to
 * the API. Programmes and academic years are Business Central master data, read from
 * the public catalogue endpoints; nothing in the dropdowns is hardcoded.
 *
 * The API creates a Draft application through the same AL operation the staff form
 * uses and creates the applicant's inactive portal account. The confirmation says
 * exactly that: the application is received, the fee is still due, and sign-in works
 * once an administrator approves the account.
 */

type FormValues = {
  // Account
  name: string; email: string; password: string; confirm: string
  // Personal information
  firstName: string; middleName: string; lastName: string; dob: string; gender: string; nationality: string; nationalId: string
  // Contact details
  phone: string; address: string; nextOfKinName: string; nextOfKinPhone: string
  // Programme selection
  programmeCode: string; intake: string; academicYear: string
  // Documents (UI-only)
  documents: string[]
}

const initial: FormValues = {
  name: '', email: '', password: '', confirm: '',
  firstName: '', middleName: '', lastName: '', dob: '', gender: '', nationality: '', nationalId: '',
  phone: '', address: '', nextOfKinName: '', nextOfKinPhone: '',
  programmeCode: '', intake: '', academicYear: '',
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
  const [submitted, setSubmitted] = useState<PublicApplicationResult | null>(null)
  const [namePrefilled, setNamePrefilled] = useState(false)
  // A ref, not the state flag: two clicks in one render both see `submitting === false`.
  const inFlight = useRef(false)

  // Real master data for the choices an applicant makes. These are the only public
  // reads in the API; they cannot see applicants or students.
  const programmesQuery = useApi(() => api.public.programmes(), [])
  const yearsQuery = useApi(() => api.public.academicYears(), [])
  const programmes = programmesQuery.data?.items ?? []
  const academicYears = yearsQuery.data?.items ?? []

  const [checked, setChecked] = useState(false)
  useEffect(() => {
    const go = () => {
      if (getSession()) router.replace('/')
      else setChecked(true)
    }
    go()
    return onSessionChange(go)
  }, [router])

  // Prefill the academic year once the catalogue answers; the applicant can change it.
  useEffect(() => {
    if (values.academicYear || academicYears.length === 0) return
    setValues((current) => ({ ...current, academicYear: academicYears[0].code }))
  }, [academicYears, values.academicYear])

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
    const onlyIfInvalid = (stepErrors: Partial<Record<keyof FormValues, string>>) =>
      Object.values(stepErrors).some(Boolean) ? stepErrors : null

    if (index === 0) {
      return onlyIfInvalid({
        name: v.name.trim().length < 2 ? 'Enter your full name.' : undefined,
        email: validateEmail(v.email) ?? undefined,
        password: validatePassword(v.password) ?? undefined,
        confirm: v.confirm !== v.password ? 'Passwords do not match.' : undefined,
      })
    }
    if (index === 1) {
      return onlyIfInvalid({
        firstName: v.firstName.trim() ? undefined : 'Enter your first name.',
        lastName: v.lastName.trim() ? undefined : 'Enter your last name.',
        dob: v.dob ? undefined : 'Enter your date of birth.',
        gender: v.gender ? undefined : 'Select your gender.',
        nationality: v.nationality ? undefined : 'Select your nationality.',
        nationalId: v.nationalId.trim() ? undefined : 'Enter your national ID or passport number.',
      })
    }
    if (index === 2) {
      return onlyIfInvalid({
        phone: v.phone.trim().length >= 9 ? undefined : 'Enter a valid phone number.',
        address: v.address.trim() ? undefined : 'Enter your residential address.',
        nextOfKinName: v.nextOfKinName.trim() ? undefined : 'Enter the next of kin name.',
        nextOfKinPhone: v.nextOfKinPhone.trim().length >= 9 ? undefined : 'Enter a valid next of kin phone number.',
      })
    }
    if (index === 3) {
      return onlyIfInvalid({
        programmeCode: v.programmeCode ? undefined : 'Select a programme.',
        intake: v.intake ? undefined : 'Select an intake.',
        academicYear: v.academicYear ? undefined : 'Select the academic year.',
      })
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

  /**
   * Final step. Every step is re-validated, so a field edited via a review shortcut
   * cannot slip through. The `submitting` guard plus the disabled button prevents a
   * double click from creating two applications.
   */
  async function handleSubmit() {
    if (inFlight.current) return

    for (let index = 0; index < STEPS.length - 1; index += 1) {
      const found = validateStep(index)
      if (found) {
        setStep(index)
        setErrors(found)
        setStepError('Please complete the highlighted fields before submitting.')
        return
      }
    }

    setErrors({})
    setStepError(null)
    inFlight.current = true
    setSubmitting(true)

    try {
      const result = await api.public.apply({
        firstName: values.firstName.trim(),
        middleName: values.middleName.trim() || undefined,
        lastName: values.lastName.trim(),
        dateOfBirth: values.dob || undefined,
        gender: values.gender === 'Female' ? 'Female' : 'Male',
        nationalIdNo: values.nationalId.trim() || undefined,
        email: values.email.trim(),
        phoneNo: values.phone.trim() || undefined,
        parentGuardianName: values.nextOfKinName.trim() || undefined,
        parentGuardianPhone: values.nextOfKinPhone.trim() || undefined,
        programmeCode: values.programmeCode,
        academicYearCode: values.academicYear,
        password: values.password,
      })

      setSubmitted(result)
    } catch (err) {
      setStepError(apiErrorMessage(err))
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  if (!checked) return <div className="auth-loading" />

  if (submitted) {
    const applicant = values.firstName || values.name.split(' ')[0] || 'applicant'
    const warnings = submitted.warnings ?? []

    return (
      <AuthShell>
        <AuthBrand />
        <div className="reg-confirmation">
          <div className="empty-icon pending-icon"><CheckCircle2 /></div>
          <h1 className="auth-title">Application received</h1>
          <p className="auth-subtitle" style={{ margin: '6px 0 0' }}>
            Thanks, {applicant} — application <strong>{submitted.applicationNo}</strong> was created in
            Business Central and is <strong>pending fee payment and admissions review</strong>.
          </p>
          <div className="status-banner pending standalone">
            <Clock3 />
            <div>
              <strong>Pending approval</strong>
              <p>
                {programmeLabel(programmes, values.programmeCode) || values.programmeCode} · {values.academicYear}. Your
                portal account
                {submitted.account?.created
                  ? ' has been created and is inactive'
                  : submitted.account?.existing
                    ? ' already exists; it becomes active once an administrator approves your application'
                    : ' will be created by the admissions office'}.
                You can sign in once an administrator approves it and registers you for units.
              </p>
            </div>
          </div>
          {warnings.map((warning) => (
            <div className="form-error-banner" role="alert" key={warning.code}>{warning.message}</div>
          ))}
          <Link href="/login" className="button primary auth-submit">Back to Sign In</Link>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell wide>
      <AuthBrand />
      <h1 className="auth-title">Student Application</h1>
      <p className="auth-subtitle">Apply for admission to Chuka University — one guided form, no duplicate entry after sign-in.</p>

      {stepError && (
        <div className="form-error-banner" role="alert">
          <span>{stepError}</span>
          {step === STEPS.length - 1 && !submitting && (
            <button type="button" className="link-button retry-submit" onClick={handleSubmit}>
              Retry submission
            </button>
          )}
        </div>
      )}

      {/* ---------------- Step 1 · Account ---------------- */}
      {step === 0 && (
        <section className="wizard-panel">
          <h3>Create your account</h3>
          <p className="muted">Your portal sign-in. It stays inactive until an administrator approves your application.</p>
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
              <input type="password" value={values.password} onChange={(e) => set('password', e.target.value)} className={errors.password ? 'invalid' : ''} placeholder="At least 8 characters" autoComplete="new-password" />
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
            <label className="form-field">Next of kin name *
              <input value={values.nextOfKinName} onChange={(e) => set('nextOfKinName', e.target.value)} placeholder="Full name" />
            </label>
            <label className="form-field">Next of kin phone *
              <input value={values.nextOfKinPhone} onChange={(e) => set('nextOfKinPhone', e.target.value)} placeholder="+254 700 000 000" autoComplete="tel" />
            </label>
          </div>
        </section>
      )}

      {/* ---------------- Step 4 · Programme selection ---------------- */}
      {step === 3 && (
        <section className="wizard-panel">
          <h3>Programme selection</h3>
          <p className="muted">Pick the programme and intake you are applying for. Programmes come from Business Central.</p>

          {programmesQuery.status === 'loading' && <p className="muted">Loading programmes…</p>}
          {programmesQuery.status === 'error' && (
            <div className="form-error-banner" role="alert">
              {apiErrorMessage(programmesQuery.error)}{' '}
              <button type="button" className="link-button" onClick={programmesQuery.reload}>Retry</button>
            </div>
          )}
          {yearsQuery.status === 'error' && (
            <div className="form-error-banner" role="alert">
              {apiErrorMessage(yearsQuery.error)}{' '}
              <button type="button" className="link-button" onClick={yearsQuery.reload}>Retry</button>
            </div>
          )}

          <div className="form-grid three">
            <label className="form-field">Programme *
              <select value={values.programmeCode} onChange={(e) => set('programmeCode', e.target.value)} className={errors.programmeCode ? 'invalid' : ''} disabled={programmes.length === 0}>
                <option value="">{programmes.length === 0 ? 'No programmes available' : 'Select a programme'}</option>
                {programmes.map((programme) => (
                  <option key={programme.code} value={programme.code}>{programme.name || programme.code}</option>
                ))}
              </select>
              {errors.programmeCode && <span className="field-error">{errors.programmeCode}</span>}
            </label>
            <label className="form-field">Intake *
              <select value={values.intake} onChange={(e) => set('intake', e.target.value)} className={errors.intake ? 'invalid' : ''}>
                <option value="">Select intake</option><option>September 2026</option><option>January 2027</option>
              </select>
              {errors.intake && <span className="field-error">{errors.intake}</span>}
            </label>
            <label className="form-field">Academic year *
              <select value={values.academicYear} onChange={(e) => set('academicYear', e.target.value)} className={errors.academicYear ? 'invalid' : ''} disabled={academicYears.length === 0}>
                <option value="">{academicYears.length === 0 ? 'No academic years available' : 'Select year'}</option>
                {academicYears.map((year) => (
                  <option key={year.code} value={year.code}>{year.description || year.code}</option>
                ))}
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
          <label className="upload-box" htmlFor="supporting-documents">
            <FileText /><strong>Select files to upload</strong><small>PDF, JPG or PNG · maximum 5MB per document</small>
            <input
              id="supporting-documents"
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              multiple
              onChange={(event) => {
                const selected = Array.from(event.target.files ?? [])
                const invalid = selected.find((file) => file.size > 5 * 1024 * 1024)
                if (invalid) {
                  setStepError(`${invalid.name} is larger than 5MB.`)
                  event.currentTarget.value = ''
                  return
                }
                set('documents', selected.map((file) => file.name))
              }}
            />
          </label>
          {values.documents.length > 0 ? (
            <div className="detail-list upload-list">
              {values.documents.map((name) => <div key={name}><span>Selected document</span><strong>{name}</strong></div>)}
            </div>
          ) : <p className="muted">No documents selected. You can continue and verify them later.</p>}
        </section>
      )}

      {/* ---------------- Step 6 · Review & submit ---------------- */}
      {step === 5 && (
        <section className="wizard-panel">
          <h3>Review your application</h3>
          <p className="muted">Verify your details before submitting. Use Previous to make corrections.</p>
          {[
            { title: 'Account', edit: 0, rows: [['Full name', values.name], ['Email address', values.email]] },
            { title: 'Personal information', edit: 1, rows: [['First name', values.firstName], ['Middle name', values.middleName], ['Last name', values.lastName], ['Date of birth', values.dob], ['Gender', values.gender], ['Nationality', values.nationality], ['National ID / Passport', values.nationalId]] },
            { title: 'Contact details', edit: 2, rows: [['Email address', values.email], ['Phone number', values.phone], ['Physical address', values.address], ['Next of kin', values.nextOfKinName], ['Next of kin phone', values.nextOfKinPhone]] },
            { title: 'Programme selection', edit: 3, rows: [['Programme', programmeLabel(programmes, values.programmeCode)], ['Intake', values.intake], ['Academic year', values.academicYear]] },
            { title: 'Supporting documents', edit: 4, rows: [['Documents selected', values.documents.length ? values.documents.join(', ') : 'None']] },
          ].map((group) => (
            <div className="review-group" key={group.title}>
              <div className="review-group-head"><strong>{group.title}</strong><button type="button" className="link-button" onClick={() => setStep(group.edit)}>Edit</button></div>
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
        <button type="button" className="button outline" onClick={goBack} disabled={step === 0 || submitting}>Previous</button>
        {step < STEPS.length - 1 ? (
          <button type="button" className="button primary" onClick={goNext}>Next</button>
        ) : (
          <button type="button" className="button primary" onClick={handleSubmit} disabled={submitting}>
            {submitting ? 'Submitting…' : (<><CheckCircle2 /> Submit</>)}
          </button>
        )}
      </div>

      <p className="auth-alt">
        Already registered? <Link href="/login">Sign in</Link>
      </p>
    </AuthShell>
  )
}

/** Programme name for the review step; falls back to the code while the catalogue loads. */
function programmeLabel(programmes: { code: string; name: string }[], code: string): string {
  if (!code) return ''
  const match = programmes.find((programme) => programme.code === code)
  return match?.name ? `${match.name} (${code})` : code
}
