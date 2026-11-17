'use client'

/**
 * Student portal screens.
 *
 * Every figure comes from `GET /api/v1/portal/me`, which the API scopes to the
 * signed-in account's email. Nothing here is sample data: when Business Central
 * cannot answer, the screen says so and offers a retry rather than filling the gap.
 *
 * The portal starts from the *application*, not from a student record, because an
 * applicant can sign in before admission. Admission, fees and registrations are
 * shown only when Business Central actually holds them.
 */

import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  Check,
  CircleDollarSign,
  ClipboardCheck,
  FileText,
  GraduationCap,
  UserCircle,
} from 'lucide-react'

import { Badge, StatCard } from '@/components/shared'
import { apiErrorMessage } from '@/lib/api/client'
import { api, type PortalApplication, type PortalOverview } from '@/lib/api/endpoints'
import { useApi } from '@/lib/api/hooks'

type PageSetter = (page: string) => void

/** Shared load state; each portal screen reads the same student-scoped aggregate. */
function usePortal() {
  const query = useApi(() => api.portal.overview(), [])
  return {
    ...query,
    overview: query.data,
    firstApplication: query.data?.applications[0],
  }
}

function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <section className="panel">
      <div className="form-error-banner" role="alert">
        {apiErrorMessage(error)}{' '}
        <button type="button" className="link-button" onClick={retry}>Retry</button>
      </div>
    </section>
  )
}

function Warnings({ warnings }: { warnings?: { code: string; message: string }[] }) {
  if (!warnings?.length) return null
  return (
    <>
      {warnings.map((warning) => (
        <div className="panel info-panel" key={warning.code} role="status">
          <AlertCircle />
          <div><strong>Some information could not be loaded</strong><p>{warning.message}</p></div>
        </div>
      ))}
    </>
  )
}

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatMoney(value?: number | null): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return '—'
  return value.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const FULL_NAME = (application: PortalApplication) =>
  [application.firstName, application.middleName, application.lastName].filter(Boolean).join(' ')

function statusTone(status?: string | null): 'green' | 'amber' | 'red' | 'neutral' {
  if (status === 'Approved') return 'green'
  if (status === 'Rejected') return 'red'
  if (status === 'Draft') return 'neutral'
  return 'amber'
}

/** Fee Paid and Waived both open the approval path (AL enum 50107). */
const feeCleared = (status?: string | null) => status === 'Paid' || status === 'Waived'

function applicationSteps(application: PortalApplication) {
  const status = application.status ?? 'Draft'
  const rejected = status === 'Rejected'
  const submitted = status !== 'Draft'
  const hodDone = status === 'HOD Approved' || status === 'Approved'
  const approved = status === 'Approved'

  const steps: { title: string; note: string; done: boolean }[] = [
    {
      title: 'Application created',
      note: formatDate(application.applicationDate),
      done: true,
    },
    {
      title: feeCleared(application.applicationFeeStatus)
        ? 'Application fee recorded'
        : 'Application fee outstanding',
      note: feeCleared(application.applicationFeeStatus)
        ? [application.applicationFeeStatus, formatDate(application.paymentDate)].filter(Boolean).join(' · ')
        : 'The finance office records your payment before review can start.',
      done: feeCleared(application.applicationFeeStatus),
    },
    {
      title: 'Submitted for review',
      note: submitted ? 'Received by the admissions office' : 'Waiting for the admissions office',
      done: submitted,
    },
  ]

  if (rejected) {
    steps.push({
      title: 'Application rejected',
      note: [formatDate(application.rejectionDate), application.rejectionReason].filter(Boolean).join(' · '),
      done: true,
    })
    return steps
  }

  steps.push(
    { title: 'Head of Department review', note: hodDone ? 'Approved by the HOD' : 'Pending', done: hodDone },
    { title: 'Dean approval', note: approved ? 'Final approval recorded' : 'Pending', done: approved },
    {
      title: 'Admission letter issued',
      note: application.admissionLetterIssued ? formatDate(application.admissionLetterIssuedDate) : 'Pending',
      done: application.admissionLetterIssued,
    },
    {
      title: 'Admission letter signed',
      note: application.admissionLetterSigned ? formatDate(application.admissionLetterSignedDate) : 'Pending',
      done: application.admissionLetterSigned,
    },
  )

  return steps
}

/** One sentence telling the applicant what happens next, derived only from stored state. */
function nextStep(application?: PortalApplication): { title: string; body: string; page?: string } {
  if (!application) {
    return {
      title: 'Start your application',
      body: 'No application is linked to this email yet. Create one to begin the admissions process.',
    }
  }

  const status = application.status ?? 'Draft'

  if (status === 'Rejected') {
    return {
      title: 'Your application was not successful',
      body: application.rejectionReason
        ? `Reason given: ${application.rejectionReason}`
        : 'Contact the admissions office for the reason and for advice on applying again.',
    }
  }

  if (!feeCleared(application.applicationFeeStatus)) {
    return {
      title: 'Pay the application fee',
      body: 'Once the finance office records your payment, the admissions office can submit your application for review.',
    }
  }

  if (status === 'Draft') {
    return {
      title: 'Waiting for submission',
      body: 'Your fee is recorded. The admissions office now submits your application to the Head of Department.',
    }
  }

  if (status === 'Submitted') {
    return {
      title: 'With the Head of Department',
      body: 'Your application is waiting for HOD review. This page updates when the decision is recorded.',
    }
  }

  if (status === 'HOD Approved') {
    return {
      title: 'With the Dean',
      body: 'The HOD approved your application. It is now waiting for the Dean’s final decision.',
    }
  }

  if (!application.admissionLetterIssued) {
    return {
      title: 'Approved — letter being prepared',
      body: 'Your application is approved. The admissions office is preparing your admission letter.',
      page: 'My Application',
    }
  }

  if (!application.admissionLetterSigned) {
    return {
      title: 'Letter issued — awaiting signature',
      body: 'Your admission letter has been issued and is waiting for the Vice-Chancellor’s signature.',
      page: 'My Application',
    }
  }

  return {
    title: 'Admission complete',
    body: 'Your admission letter is signed. Check your email for the letter and any registration instructions.',
    page: 'Registration',
  }
}

function StatusBanner({ application }: { application?: PortalApplication }) {
  if (!application) return null
  const status = application.status ?? 'Draft'

  if (status === 'Rejected') {
    return (
      <div className="status-banner rejected standalone">
        <AlertCircle />
        <div>
          <strong>Application {application.applicationNo} was not successful</strong>
          <p>{application.rejectionReason || 'Contact the admissions office for the reason behind this decision.'}</p>
        </div>
      </div>
    )
  }

  const tone = status === 'Approved' ? 'approved' : 'pending'
  const title =
    status === 'Approved'
      ? `Application ${application.applicationNo} approved`
      : status === 'HOD Approved'
        ? `Application ${application.applicationNo} approved by the HOD`
        : status === 'Submitted'
          ? `Application ${application.applicationNo} is under review`
          : `Application ${application.applicationNo} is not submitted yet`

  const detail =
    status === 'Approved'
      ? application.admissionLetterSigned
        ? 'Your admission letter is signed. Your student record is active.'
        : 'Your application is approved. The admission letter is being processed.'
      : feeCleared(application.applicationFeeStatus)
        ? 'Your application fee is recorded.'
        : 'Your application fee has not been recorded yet, so review cannot begin.'

  return (
    <div className={`status-banner ${tone} standalone`}>
      {status === 'Approved' ? <Check /> : <CalendarDays />}
      <div>
        <strong>{title}</strong>
        <p>{detail}</p>
      </div>
    </div>
  )
}

function ApplicationTimeline({ application }: { application: PortalApplication }) {
  const steps = applicationSteps(application)
  const currentIndex = steps.findIndex((step) => !step.done)

  return (
    <div className="timeline">
      {steps.map((step, index) => (
        <div className={`timeline-item ${step.done ? 'done' : ''}`} key={step.title}>
          <span>{step.done ? <Check /> : index + 1}</span>
          <div>
            <strong>{step.title}</strong>
            <small>{step.note}</small>
            {index === currentIndex && <p>This is the current stage.</p>}
          </div>
        </div>
      ))}
    </div>
  )
}

function NoApplication() {
  return (
    <section className="panel">
      <div className="empty-state">
        <div className="empty-icon"><FileText /></div>
        <h3>No application for this email</h3>
        <p className="muted">
          We could not find an application linked to your account. If you applied with a different
          email, contact the admissions office. Otherwise, start a new application.
        </p>
        <a className="button primary" href="/register">Start an application</a>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                            */
/* ------------------------------------------------------------------ */

export function StudentPortalDashboard({ name, setPage }: { name: string; setPage: PageSetter }) {
  const { status, error, overview, firstApplication, reload } = usePortal()

  if (status === 'loading') return <section className="panel"><div className="table-empty">Loading your portal…</div></section>
  if (status === 'error') return <LoadError error={error} retry={reload} />

  const next = nextStep(firstApplication)
  const admission = overview?.admission
  const application = firstApplication

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Student Portal</p>
          <h2>Welcome, {name.split(' ')[0]}</h2>
          <p className="muted">Track your application, admission and fees.</p>
        </div>
        {application && (
          <button className="button primary" onClick={() => setPage('My Application')}>
            <FileText /> View application
          </button>
        )}
      </div>

      <Warnings warnings={overview?.warnings} />

      {!application ? <NoApplication /> : (
        <>
          <StatusBanner application={application} />

          <div className="stat-grid">
            <StatCard
              label="Application"
              value={application.status ?? '—'}
              note={application.applicationNo}
              icon={FileText}
              tone="green"
              showTrend={false}
            />
            <StatCard
              label="Application fee"
              value={application.applicationFeeStatus ?? '—'}
              note={formatMoney(application.paymentAmount) === '—' ? 'no payment recorded' : `recorded ${formatDate(application.paymentDate)}`}
              icon={CircleDollarSign}
              tone="amber"
              showTrend={false}
            />
            <StatCard
              label="Admission"
              value={admission ? 'Admitted' : 'Not yet'}
              note={admission ? admission.studentNo : 'no student record yet'}
              icon={GraduationCap}
              tone="purple"
              showTrend={false}
            />
            <StatCard
              label="Programme"
              value={application.programmeName ?? application.programmeCode ?? '—'}
              note={application.academicYearCode ? `academic year ${application.academicYearCode}` : 'academic year not set'}
              icon={BookOpen}
              tone="green"
              showTrend={false}
            />
          </div>

          <div className="content-grid bottom-grid">
            <section className="panel">
              <div className="panel-heading">
                <div><h3>Application progress</h3><p className="muted">{FULL_NAME(application)} · {application.applicationNo}</p></div>
                <Badge tone={statusTone(application.status)}>{application.status ?? 'Unknown'}</Badge>
              </div>
              <ApplicationTimeline application={application} />
            </section>

            <div className="student-side">
              <section className="panel">
                <div className="panel-heading"><div><h3>What happens next</h3><p className="muted">Your current action</p></div></div>
                <div className="status-summary">
                  <div><ClipboardCheck /><strong>{next.title}</strong><span>{next.body}</span></div>
                </div>
                {next.page && (
                  <div className="status-actions">
                    <button className="button outline" onClick={() => setPage(next.page!)}>Open {next.page}</button>
                  </div>
                )}
              </section>

              <section className="panel">
                <div className="panel-heading"><div><h3>Your details</h3><p className="muted">As stored in Business Central</p></div></div>
                <div className="detail-list">
                  <div><span>Full name</span><strong>{FULL_NAME(application)}</strong></div>
                  <div><span>Email</span><strong>{application.email ?? '—'}</strong></div>
                  <div><span>Phone</span><strong>{application.phoneNo ?? '—'}</strong></div>
                  <div><span>Customer No.</span><strong>{overview?.account.customerNo ?? '—'}</strong></div>
                </div>
              </section>
            </div>
          </div>
        </>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* My Application                                                       */
/* ------------------------------------------------------------------ */

export function StudentPortalApplications({ setPage }: { setPage: PageSetter }) {
  const { status, error, overview, reload } = usePortal()

  if (status === 'loading') return <section className="panel"><div className="table-empty">Loading your application…</div></section>
  if (status === 'error') return <LoadError error={error} retry={reload} />

  const applications = overview?.applications ?? []

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Student Portal</p>
          <h2>My application</h2>
          <p className="muted">The details Business Central holds for your application.</p>
        </div>
        <button className="button outline" onClick={() => setPage('Dashboard')}>Back to dashboard</button>
      </div>

      <Warnings warnings={overview?.warnings} />

      {applications.length === 0 ? <NoApplication /> : applications.map((application) => (
        <section className="panel" key={application.applicationNo} style={{ marginBottom: 18 }}>
          <div className="panel-heading">
            <div>
              <h3>{application.applicationNo}</h3>
              <p className="muted">
                {application.programmeName ?? application.programmeCode ?? 'Programme not set'} ·{' '}
                {application.academicYearCode ?? 'Academic year not set'}
              </p>
            </div>
            <Badge tone={statusTone(application.status)}>{application.status ?? 'Unknown'}</Badge>
          </div>

          <div className="detail-grid">
            <div>
              <h4 style={{ margin: '0 0 12px', fontSize: 13 }}>Applicant details</h4>
              <div className="detail-list">
                <div><span>Full name</span><strong>{FULL_NAME(application)}</strong></div>
                <div><span>Date of birth</span><strong>{formatDate(application.dateOfBirth)}</strong></div>
                <div><span>Gender</span><strong>{application.gender ?? '—'}</strong></div>
                <div><span>National ID / Passport</span><strong>{application.nationalIdNo ?? '—'}</strong></div>
                <div><span>Email</span><strong>{application.email ?? '—'}</strong></div>
                <div><span>Phone</span><strong>{application.phoneNo ?? '—'}</strong></div>
                <div><span>Next of kin</span><strong>{application.parentGuardianName ?? '—'}</strong></div>
                <div><span>Next of kin phone</span><strong>{application.parentGuardianPhone ?? '—'}</strong></div>
              </div>

              <h4 style={{ margin: '20px 0 12px', fontSize: 13 }}>Application</h4>
              <div className="detail-list">
                <div><span>Programme</span><strong>{application.programmeName ?? application.programmeCode ?? '—'}</strong></div>
                <div><span>Academic year</span><strong>{application.academicYearCode ?? '—'}</strong></div>
                <div><span>Application date</span><strong>{formatDate(application.applicationDate)}</strong></div>
                <div><span>Fee status</span><strong>{application.applicationFeeStatus ?? '—'}</strong></div>
                <div><span>Payment reference</span><strong>{application.paymentCode ?? '—'}</strong></div>
                <div><span>Amount recorded</span><strong>{formatMoney(application.paymentAmount)}</strong></div>
                <div><span>Letter issued</span><strong>{application.admissionLetterIssued ? formatDate(application.admissionLetterIssuedDate) : 'Not yet'}</strong></div>
                <div><span>Letter signed</span><strong>{application.admissionLetterSigned ? formatDate(application.admissionLetterSignedDate) : 'Not yet'}</strong></div>
              </div>

              {application.status === 'Rejected' && (
                <div className="status-banner rejected standalone">
                  <AlertCircle />
                  <div>
                    <strong>Not successful</strong>
                    <p>{application.rejectionReason || 'No reason was recorded. Contact the admissions office.'}</p>
                  </div>
                </div>
              )}
            </div>

            <div>
              <h4 style={{ margin: '0 0 12px', fontSize: 13 }}>Progress</h4>
              <ApplicationTimeline application={application} />
            </div>
          </div>
        </section>
      ))}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Registration                                                         */
/* ------------------------------------------------------------------ */

export function StudentPortalRegistration({ setPage }: { setPage: PageSetter }) {
  const { status, error, overview, reload } = usePortal()

  if (status === 'loading') return <section className="panel"><div className="table-empty">Loading your registration…</div></section>
  if (status === 'error') return <LoadError error={error} retry={reload} />

  const registrations = overview?.registrations ?? []
  const admission = overview?.admission

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Student Portal</p>
          <h2>Semester registration</h2>
          <p className="muted">Registrations and units recorded in Business Central.</p>
        </div>
        <button className="button outline" onClick={() => setPage('Dashboard')}>Back to dashboard</button>
      </div>

      <Warnings warnings={overview?.warnings} />

      {!admission ? (
        <section className="panel">
          <div className="empty-state">
            <div className="empty-icon"><ClipboardCheck /></div>
            <h3>Registration opens after admission</h3>
            <p className="muted">
              A student record is created when your application is approved and your admission letter
              is signed. Semester registration appears here after that.
            </p>
          </div>
        </section>
      ) : (
        <>
          <div className="panel info-panel" style={{ marginBottom: 18 }}>
            <UserCircle />
            <div>
              <strong>{admission.studentNo}</strong>
              <p>
                {admission.programmeName ?? admission.programmeCode ?? 'Programme not set'} ·{' '}
                {admission.academicYearCode ?? 'Academic year not set'} ·{' '}
                {admission.blocked ? 'account blocked' : 'account not blocked'}
              </p>
            </div>
          </div>

          {registrations.length === 0 ? (
            <section className="panel">
              <div className="empty-state">
                <div className="empty-icon"><ClipboardCheck /></div>
                <h3>No semester registration yet</h3>
                <p className="muted">Registration is entered by the registrar once the semester opens.</p>
              </div>
            </section>
          ) : registrations.map((registration) => (
            <section className="panel table-panel" key={registration.registrationNo} style={{ marginBottom: 18 }}>
              <div className="panel-heading">
                <div>
                  <h3>{registration.semesterCode ?? registration.registrationNo}</h3>
                  <p className="muted">
                    {registration.registrationNo} · registered {formatDate(registration.registrationDate)}
                  </p>
                </div>
                <Badge tone={registration.status === 'Registered' ? 'green' : registration.status === 'Cancelled' ? 'red' : 'amber'}>
                  {registration.status ?? 'Unknown'}
                </Badge>
              </div>
              {registration.units.length === 0 ? (
                <div className="table-empty">No unit lines recorded for this registration.</div>
              ) : (
                <table>
                  <thead>
                    <tr><th>Unit</th><th>Stage</th><th>Type</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {registration.units.map((unit) => (
                      <tr key={`${registration.registrationNo}-${unit.lineNo}`}>
                        <td><strong>{unit.unitCode}</strong></td>
                        <td>{unit.stage}</td>
                        <td>{unit.mandatory ? 'Mandatory' : 'Elective'}</td>
                        <td>{unit.status ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          ))}
        </>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Fees                                                                 */
/* ------------------------------------------------------------------ */

export function StudentPortalFees({ setPage }: { setPage: PageSetter }) {
  const { status, error, overview, firstApplication, reload } = usePortal()

  if (status === 'loading') return <section className="panel"><div className="table-empty">Loading your fees…</div></section>
  if (status === 'error') return <LoadError error={error} retry={reload} />

  const fees = overview?.fees
  const invoices = fees?.invoices ?? []
  const billed = invoices.reduce((total, invoice) => total + invoice.total, 0)

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Student Portal</p>
          <h2>Fees</h2>
          <p className="muted">Your application fee and the charges raised against your student account.</p>
        </div>
        <button className="button outline" onClick={() => setPage('Dashboard')}>Back to dashboard</button>
      </div>

      <Warnings warnings={overview?.warnings} />

      <div className="stat-grid">
        <StatCard
          label="Application fee"
          value={fees?.applicationFeeStatus ?? '—'}
          note={firstApplication ? firstApplication.applicationNo : 'no application'}
          icon={FileText}
          tone="amber"
          showTrend={false}
        />
        <StatCard
          label="Amount recorded"
          value={formatMoney(firstApplication?.paymentAmount)}
          note={firstApplication?.paymentDate ? `recorded ${formatDate(firstApplication.paymentDate)}` : 'no payment recorded'}
          icon={CircleDollarSign}
          tone="green"
          showTrend={false}
        />
        <StatCard
          label="Invoices raised"
          value={String(invoices.length)}
          note={formatMoney(billed)}
          icon={ClipboardCheck}
          tone="purple"
          showTrend={false}
        />
      </div>

      <section className="panel table-panel">
        <div className="panel-heading">
          <div><h3>Charges raised</h3><p className="muted">One row per charge on each invoice</p></div>
        </div>

        {invoices.length === 0 ? (
          <div className="table-empty">
            No invoices have been raised against your student account yet.
          </div>
        ) : invoices.map((invoice) => (
          <div key={invoice.invoiceNo} style={{ marginBottom: 18 }}>
            <div className="panel-heading">
              <div><h4 style={{ margin: 0, fontSize: 12 }}>{invoice.invoiceNo}</h4><p className="muted">{formatDate(invoice.invoiceDate)}</p></div>
              <strong>{formatMoney(invoice.total)}</strong>
            </div>
            <table>
              <thead>
                <tr><th>Charge</th><th>Semester</th><th>Amount</th><th>Credit note</th></tr>
              </thead>
              <tbody>
                {invoice.items.map((item, index) => (
                  <tr key={`${invoice.invoiceNo}-${item.chargeCode}-${index}`}>
                    <td><strong>{item.chargeCode}</strong></td>
                    <td>{item.semesterCode}</td>
                    <td>{formatMoney(item.amount)}</td>
                    <td>{item.credited ? item.creditMemoNo ?? 'Credited' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </section>

      <div className="panel info-panel" style={{ marginTop: 18 }}>
        <AlertCircle />
        <div>
          <strong>These are charges, not a statement of payments</strong>
          <p>
            The portal lists what Business Central has billed to your account. Payments and the running
            balance are recorded by the finance office; the current API does not expose a ledger balance,
            so none is shown here rather than showing an estimate.
          </p>
        </div>
      </div>
    </>
  )
}
