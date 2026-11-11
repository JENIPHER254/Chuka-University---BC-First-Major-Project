/**
 * Role-scoped data-table pages for every dataset in the system.
 * All tables share RecordTable: search + filters + pagination + CSV export.
 * Data visibility is filtered with scopeForRole (frontend demo scoping only).
 */
'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowUp,
  Check,
  ClipboardCheck,
  Download,
  Eye,
  FileSignature,
  FileText,
  GraduationCap,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react'

import { Badge, Pagination, useTablePagination } from '@/components/shared'
import type {
  Application,
  ApplicationInput,
  AcademicYear,
  Programme,
  SemesterRegistration,
  Semester,
  Student as ApiStudent,
  Unit,
  UnitRegistrationLine,
} from '@/lib/api/endpoints'
import {
  admissionLetters,
  applications,
  departmentToFaculty,
  feePayments,
  FEE_THRESHOLD_PERCENT,
  lecturers,
  programs,
  programToDepartment,
  semesterRegistrations,
  semesterTerms,
  students,
  studentCharges,
  systemActivity,
  units,
  workflowApplications,
  workflowStatusTone,
  type FeeBalance,
  type Student,
} from '@/lib/mock-data'
import { scopeForRole, type Role } from '@/lib/roles'
import { apiErrorMessage } from '@/lib/api/client'
import { api } from '@/lib/api/endpoints'
import { useApi } from '@/lib/api/hooks'

type PageSetter = (page: string) => void
const initials = (name: string) => name.split(' ').map((part) => part[0]).join('').toUpperCase().slice(0, 2)
const money = (n: number) => n.toLocaleString('en-US')

/* ------------------------------------------------------------------ */
/* Generic record table: search + filters + export + pagination         */
/* ------------------------------------------------------------------ */

type Column<Row> = {
  label: string
  render: (row: Row) => React.ReactNode
  text: (row: Row) => string
  exportable?: boolean
}

type FilterSpec<Row> = {
  ariaLabel: string
  options: readonly string[]
  /** Returns true when the row passes the chosen option (default "all"). */
  predicate: (row: Row, value: string) => boolean
}

export function RecordTable<Row>({
  rows,
  keyOf,
  columns,
  searchPlaceholder,
  searchOf,
  filters,
  emptyLabel,
  exportName,
  footerNote,
  loading,
  error,
  onRetry,
}: {
  rows: Row[]
  keyOf: (row: Row) => string
  columns: Column<Row>[]
  searchPlaceholder?: string
  searchOf?: (row: Row) => string
  filters?: FilterSpec<Row>[]
  emptyLabel?: string
  exportName?: string
  footerNote?: string
  /** Real request state. When supplied it replaces the placeholder timer below. */
  loading?: boolean
  /** A message to show instead of records, e.g. a failed request. */
  error?: string | null
  onRetry?: () => void
}) {
  const [query, setQuery] = useState('')
  const [filterValues, setFilterValues] = useState<Record<string, string>>({})
  const [loaded, setLoaded] = useState(false)

  // Placeholder for the pages still driven by mock data (Phase 3 replaces them).
  // A page that passes `loading` is driven by its real request instead, so no
  // timer runs and no fake progress is shown.
  useEffect(() => {
    if (loading !== undefined) return
    const timer = window.setTimeout(() => setLoaded(true), 320)
    return () => window.clearTimeout(timer)
  }, [loading])

  const isLoaded = loading === undefined ? loaded : !loading

  const filtered = useMemo(() => rows.filter((row) => {
    if (searchOf && query.trim() && !searchOf(row).toLowerCase().includes(query.trim().toLowerCase())) return false
    if (!filters) return true
    return filters.every((f, i) => {
      const value = filterValues[i] ?? f.options[0]
      return f.predicate(row, value)
    })
  }), [rows, query, filters, filterValues, searchOf])

  const paging = useTablePagination(filtered.length)
  const visible = paging.slice(filtered)

  const changeFilter = (index: number, value: string) => {
    setFilterValues((prev) => ({ ...prev, [index]: value }))
    paging.setPageNum(1)
  }

  const exportCsv = () => {
    if (!exportName) return
    const exportColumns = columns.filter((column) => column.exportable !== false)
    const lines = [exportColumns.map((c) => c.label), ...filtered.map((row) => exportColumns.map((c) => c.text(row)))]
    const csv = lines.map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${exportName}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const colCount = columns.length + 1

  return (
    <>
      <div className="toolbar">
        {searchOf && (
          <div className="search">
            <Search />
            <input placeholder={searchPlaceholder} value={query} onChange={(e) => { setQuery(e.target.value); paging.setPageNum(1) }} />
          </div>
        )}
        {filters?.map((f, i) => (
          <select key={f.ariaLabel} value={filterValues[i] ?? f.options[0]} onChange={(e) => changeFilter(i, e.target.value)} aria-label={f.ariaLabel}>
            {f.options.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        ))}
        {exportName && (
          <button className="button outline" onClick={exportCsv}><Download /> Export {filtered.length} to CSV</button>
        )}
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th className="num-col">#</th>
              {columns.map((c) => <th key={c.label}>{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {!isLoaded && !error && <tr><td colSpan={colCount} className="table-empty">Loading records…</td></tr>}
            {error && (
              <tr>
                <td colSpan={colCount} className="table-empty">
                  {error}
                  {onRetry && <> <button className="view-button" onClick={onRetry}>Retry</button></>}
                </td>
              </tr>
            )}
            {isLoaded && !error && visible.length === 0 && (
              <tr>
                <td colSpan={colCount} className="table-empty">
                  {rows.length === 0
                    ? (emptyLabel ?? 'No records available yet.')
                    : 'No records match your search or filters. Clear the filters to see more results.'}
                </td>
              </tr>
            )}
            {isLoaded && !error && visible.map((row, i) => (
              <tr key={keyOf(row)}>
                <td className="num-col"><span className="row-number">{paging.start + i + 1}</span></td>
                {columns.map((c) => <td key={c.label}>{c.render(row)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination total={filtered.length} current={paging.currentPage} totalPages={paging.totalPages} pageSize={paging.pageSize} onPage={paging.setPageNum} onPageSize={paging.setPageSize} />
      {footerNote && <p className="records-footer-note">{footerNote}</p>}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Role scoping helpers                                                 */
/* ------------------------------------------------------------------ */

type ScopedRow = { department?: string; faculty?: string; name?: string; program?: string }

/** Filters a dataset down to what this role may see (demo frontend scoping). */
export function scopeRows<Row extends ScopedRow>(rows: Row[], role: Role, viaProgram = false): Row[] {
  const scope = scopeForRole(role)
  return rows.filter((row) => {
    if (scope.selfName && row.name !== scope.selfName) return false
    if (scope.department) {
      const dept = viaProgram && row.program ? programToDepartment(row.program) : row.department
      if (!dept || dept !== scope.department) return false
    }
    if (scope.faculty) {
      const faculty = row.faculty ?? (row.department ? departmentToFaculty(row.department) : viaProgram && row.program ? departmentToFaculty(programToDepartment(row.program)) : '')
      if (!faculty || faculty !== scope.faculty) return false
    }
    return true
  })
}

/* ------------------------------------------------------------------ */
/* Profile modals (view-only)                                           */
/* ------------------------------------------------------------------ */

export function StudentProfileModal({ admission, onClose }: { admission: string; onClose: () => void }) {
  const student = students.find((s) => s.admission === admission) as Student | undefined
  const registration = student ? semesterRegistrations.find((r) => r.admission === admission) : undefined
  // Fee balances are Business Central data; showing a fixture here would put an
  // invented amount next to a real student record, so this section stays blank
  // until the finance reads are wired.
  if (!student) return null
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close">✕</button>
        <h2>Student profile</h2>
        <section className="panel">
          <div className="detail-list">
            <div><span>Full name</span><strong>{student.name}</strong></div>
            <div><span>Admission number</span><strong>{student.admission}</strong></div>
            <div><span>Gender</span><strong>{student.gender}</strong></div>
            <div><span>Email address</span><strong>{student.email}</strong></div>
            <div><span>Phone number</span><strong>{student.phone}</strong></div>
            <div><span>Admission status</span><Badge tone={student.admissionStatus === 'Active' ? 'green' : student.admissionStatus === 'Deferred' ? 'blue' : 'neutral'}>{student.admissionStatus}</Badge></div>
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading"><h3>Program &amp; academic stage</h3></div>
          <div className="detail-list">
            <div><span>Program</span><strong>{student.program}</strong></div>
            <div><span>Department</span><strong>{student.department}</strong></div>
            <div><span>Faculty</span><strong>{student.faculty}</strong></div>
            <div><span>Academic year</span><strong>{student.year}</strong></div>
            <div><span>Academic stage</span><strong>Year {student.yearOfStudy} · Semester {student.semester}</strong></div>
            <div><span>Intake</span><strong>{student.intake}</strong></div>
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading"><h3>Semester registration</h3></div>
          <div className="detail-list">
            <div><span>Registration ref</span><strong>{registration?.ref ?? '—'}</strong></div>
            <div><span>Status</span><Badge tone={registration?.status === 'Approved' ? 'green' : registration?.status === 'Pending' ? 'amber' : registration?.status === 'Deferred' ? 'blue' : 'red'}>{registration?.status ?? 'Not registered'}</Badge></div>
            <div><span>Units registered</span><strong>{registration ? `${registration.units} units` : '—'}</strong></div>
            <div><span>Submitted</span><strong>{registration?.submitted ?? '—'}</strong></div>
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading"><h3>Fee eligibility ({FEE_THRESHOLD_PERCENT}% payment threshold)</h3></div>
          <div className="detail-list">
            <div><span>Invoiced (semester)</span><strong>—</strong></div>
            <div><span>Paid</span><strong>—</strong></div>
            <div><span>Balance</span><strong>—</strong></div>
            <div><span>Eligibility</span><Badge tone="neutral">No fee data from Business Central</Badge></div>
          </div>
        </section>
      </div>
    </div>
  )
}

export function LecturerProfileModal({ staffNo, onClose }: { staffNo: string; onClose: () => void }) {
  const lecturer = lecturers.find((l) => l.staffNo === staffNo)
  if (!lecturer) return null
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close">✕</button>
        <h2>Lecturer profile</h2>
        <section className="panel">
          <div className="detail-list">
            <div><span>Full name</span><strong>{lecturer.name}</strong></div>
            <div><span>Staff number</span><strong>{lecturer.staffNo}</strong></div>
            <div><span>Designation</span><strong>{lecturer.designation}</strong></div>
            <div><span>Department</span><strong>{lecturer.department}</strong></div>
            <div><span>Faculty</span><strong>{lecturer.faculty}</strong></div>
            <div><span>Account status</span><Badge tone={lecturer.status === 'Active' ? 'green' : 'neutral'}>{lecturer.status}</Badge></div>
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading"><h3>Teaching load</h3></div>
          <div className="detail-list">
            <div><span>Units assigned</span><strong>{lecturer.unitsAssigned} units this semester</strong></div>
            <div><span>Students taught</span><strong>{lecturer.studentsTaught} students</strong></div>
            <div><span>Email address</span><strong>{lecturer.email}</strong></div>
            <div><span>Phone number</span><strong>{lecturer.phone}</strong></div>
          </div>
        </section>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Page scaffolding                                                     */
/* ------------------------------------------------------------------ */

type PageProps = { role: Role; setPage: PageSetter }

function TablePage({ eyebrow, title, subtitle, action, children }: {
  eyebrow: string
  title: string
  subtitle: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h2>{title}</h2>
          <p className="muted">{subtitle}</p>
        </div>
        {action}
      </div>
      <section className="panel table-panel full-panel">
        {children}
      </section>
    </>
  )
}

const programOptions = programs.map((p) => p.name)

function statusOptions(values: readonly string[], allLabel: string) {
  return [allLabel, ...values]
}

/* ------------------------------------------------------------------ */
/* Applications                                                         */
/* ------------------------------------------------------------------ */

const applicantName = (a: Application) => [a.firstName, a.middleName, a.lastName].filter(Boolean).join(' ')

/**
 * Applications — the sidebar's Admissions entry.
 *
 * Rows come from AL API page 50187 through `GET /api/v1/applications`, so this is
 * the same register the HOD/Dean workflow writes; the page holds no copy of its
 * own. "View" opens the record as Business Central stores it, including the audit
 * trail, instead of navigating to a page that cannot know which application was
 * meant.
 */
export function ApplicationsPage({ setPage, role }: PageProps) {
  const { status, data, error, reload } = useApi(() => api.applications.list({ top: 100 }), [])
  const rows = data?.items ?? []
  const [viewing, setViewing] = useState<Application | null>(null)
  const [paymentFor, setPaymentFor] = useState<Application | null>(null)
  const [issuingLetterFor, setIssuingLetterFor] = useState<string | null>(null)
  const [letterMessage, setLetterMessage] = useState<string | null>(null)

  const issueAdmissionLetter = async (application: Application) => {
    setIssuingLetterFor(application.applicationNo)
    setLetterMessage(null)
    try {
      await api.applications.issueAdmissionLetter(application.applicationNo)
      setLetterMessage(`Admission letter issued for ${applicantName(application)}. Student status is now Admitted.`)
      reload()
    } catch (err) {
      setLetterMessage(apiErrorMessage(err))
    } finally {
      setIssuingLetterFor(null)
    }
  }

  const programmeOptions = Array.from(
    new Set(rows.map((a) => a.programmeCode).filter((code): code is string => Boolean(code))),
  )

  return (
    <TablePage
      eyebrow="Admissions"
      title="Applications"
      subtitle={
        status === 'ready'
          ? rows.length + ' application records from Business Central.'
          : 'Applications are read from Business Central.'
      }
      action={
        <div className="heading-actions">
          <button className="button outline" onClick={() => setPage('Approval Status')}>
            <ClipboardCheck /> Approval status
          </button>
          {(role === 'Admissions Officer' || role === 'System Administrator') && <button className="button primary" onClick={() => setPage('New Application')}>
            <Plus /> New application
          </button>}
        </div>
      }
    >
      {letterMessage && <div className="success-banner inline-banner" role="status"><Check /> {letterMessage}</div>}
      <RecordTable
        rows={rows}
        keyOf={(a) => a.applicationNo}
        searchPlaceholder="Search by name, application no. or program…"
        searchOf={(a) =>
          [a.applicationNo, applicantName(a), a.programmeCode, a.academicYearCode, a.status]
            .filter(Boolean)
            .join(' ')
        }
        exportName="applications"
        loading={status === 'loading'}
        error={status === 'error' ? apiErrorMessage(error) : undefined}
        onRetry={reload}
        emptyLabel="No applications are stored in Business Central yet."
        filters={[
          {
            ariaLabel: 'Filter by status',
            options: statusOptions(['Draft', 'Submitted', 'HOD Approved', 'Approved', 'Rejected'], 'All statuses'),
            predicate: (a, v) => v.startsWith('All') || a.status === v,
          },
          {
            ariaLabel: 'Filter by program',
            options: statusOptions(programmeOptions, 'All programs'),
            predicate: (a, v) => v.startsWith('All') || a.programmeCode === v,
          },
          {
            ariaLabel: 'Filter by academic year',
            options: statusOptions(
              Array.from(new Set(rows.map((a) => a.academicYearCode).filter((y): y is string => Boolean(y)))),
              'All academic years',
            ),
            predicate: (a, v) => v.startsWith('All') || a.academicYearCode === v,
          },
        ]}
        columns={[
          { label: 'Application', text: (a) => a.applicationNo, render: (a) => <strong>{a.applicationNo}</strong> },
          {
            label: 'Applicant',
            text: applicantName,
            render: (a: Application) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(applicantName(a) || '?')}</div>
                <div>
                  <strong>{applicantName(a) || '—'}</strong>
                  <span>{a.email || a.phoneNo || '—'}</span>
                </div>
              </div>
            ),
          },
          { label: 'Program', text: (a) => a.programmeCode ?? '—', render: (a: Application) => a.programmeCode ?? '—' },
          {
            label: 'Academic year',
            text: (a) => a.academicYearCode ?? '—',
            render: (a: Application) => a.academicYearCode ?? '—',
          },
          {
            label: 'Fee',
            text: (a) => a.applicationFeeStatus ?? '—',
            render: (a: Application) => (
              <Badge tone={a.applicationFeeStatus === 'Paid' ? 'green' : a.applicationFeeStatus ? 'amber' : 'neutral'}>
                {a.applicationFeeStatus ?? '—'}
              </Badge>
            ),
          },
          {
            label: 'Status',
            text: (a) => a.status ?? '—',
            render: (a: Application) => <Badge tone={applicationStatusTone(a.status)}>{a.status ?? '—'}</Badge>,
          },
          { label: 'Applied', text: (a) => a.applicationDate ?? '', render: (a: Application) => formatBcDate(a.applicationDate) },
          {
            label: 'Actions',
            text: (a) => role === 'Admissions Officer' && a.status === 'Draft' && (a.applicationFeeStatus === 'Paid' || a.applicationFeeStatus === 'Waived') ? 'Review and submit' : a.applicationFeeStatus === 'Paid' || a.applicationFeeStatus === 'Waived' ? 'View' : 'View Record payment',
            render: (a: Application) => (
              <div className="table-actions">
                <button className="view-button" onClick={() => setViewing(a)}>{role === 'Admissions Officer' && a.status === 'Draft' && (a.applicationFeeStatus === 'Paid' || a.applicationFeeStatus === 'Waived') ? 'Review & submit' : 'View details'}</button>
                {role === 'System Administrator' && a.status === 'Draft' && a.applicationFeeStatus !== 'Paid' && a.applicationFeeStatus !== 'Waived' && (
                  <button className="view-button payment-action" onClick={() => setPaymentFor(a)}>Record payment</button>
                )}
                {role === 'Registrar' && a.status === 'Approved' && !a.admissionLetterIssued && (
                  <button className="view-button" disabled={issuingLetterFor === a.applicationNo} onClick={() => void issueAdmissionLetter(a)}>
                    {issuingLetterFor === a.applicationNo ? 'Issuing…' : 'Issue admission letter'}
                  </button>
                )}
              </div>
            ),
          },
        ]}
      />
      {viewing && <ApplicationRecordModal application={viewing} role={role} onClose={() => setViewing(null)} onUpdated={reload} />}
      {paymentFor && <ApplicationPaymentModal application={paymentFor} onClose={() => setPaymentFor(null)} onUpdated={reload} />}
    </TablePage>
  )
}

/** AL enum "CHU Application Status" (50101): Draft → Submitted → HOD Approved → Approved / Rejected. */
function applicationStatusTone(value: string | null): 'green' | 'amber' | 'red' | 'neutral' | 'blue' {
  if (value === 'Approved') return 'green'
  if (value === 'Rejected') return 'red'
  if (value === 'HOD Approved') return 'blue'
  if (value === 'Draft') return 'neutral'
  return 'amber'
}

/** One application as Business Central stores it, with the approval audit trail. */
function ApplicationRecordModal({ application, role, onClose, onUpdated }: { application: Application; role: Role; onClose: () => void; onUpdated: () => void }) {
  const [current, setCurrent] = useState(application)
  const decided = current.hodApprovedBy || current.deanApprovedBy || current.rejectedBy
  const canSubmit = role === 'System Administrator' || role === 'Admissions Officer'
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState<'submit' | null>(null)

  async function submitApplication() {
    setError(null)
    setBusy(true)
    try {
      const result = await api.applications.submit(current.applicationNo)
      if (result.application) setCurrent(result.application)
      onUpdated()
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <h2>{applicantName(current) || current.applicationNo}</h2>
        <p>{current.applicationNo} · {current.programmeCode ?? 'no programme'}</p>
        <section className="panel">
          <div className="panel-heading"><h3>Applicant information</h3><Badge tone={applicationStatusTone(current.status)}>{current.status ?? '—'}</Badge></div>
          <div className="detail-list">
            <div><span>Application no.</span><strong>{current.applicationNo}</strong></div>
            <div><span>Gender</span><strong>{current.gender ?? '—'}</strong></div>
            <div><span>Date of birth</span><strong>{formatBcDate(current.dateOfBirth)}</strong></div>
            <div><span>National ID</span><strong>{current.nationalIdNo ?? '—'}</strong></div>
            <div><span>Passport no.</span><strong>{current.passportNo ?? '—'}</strong></div>
            <div><span>Email address</span><strong>{current.email ?? '—'}</strong></div>
            <div><span>Phone number</span><strong>{current.phoneNo ?? '—'}</strong></div>
            <div><span>Next of kin</span><strong>{current.parentGuardianName ?? '—'}</strong></div>
            <div><span>Next of kin phone</span><strong>{current.parentGuardianPhone ?? '—'}</strong></div>
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading"><h3>Program &amp; fee</h3></div>
          <div className="detail-list">
            <div><span>Program</span><strong>{current.programmeCode ?? '—'}</strong></div>
            <div><span>Academic year</span><strong>{current.academicYearCode ?? '—'}</strong></div>
            <div><span>Application date</span><strong>{formatBcDate(current.applicationDate)}</strong></div>
            <div><span>Application fee</span><Badge tone={current.applicationFeeStatus === 'Paid' ? 'green' : 'amber'}>{current.applicationFeeStatus ?? '—'}</Badge></div>
          {(current.paymentCode || current.paymentDate || current.paymentAmount != null) && <>
              <div><span>Payment code</span><strong>{current.paymentCode ?? '—'}</strong></div>
              <div><span>Payment date</span><strong>{formatBcDate(current.paymentDate)}</strong></div>
              <div><span>Payment amount</span><strong>{current.paymentAmount == null ? '—' : money(current.paymentAmount)}</strong></div>
            </>}
          </div>
          {canSubmit && current.status === 'Draft' && (current.applicationFeeStatus === 'Paid' || current.applicationFeeStatus === 'Waived') && (
            <div className="form-actions" style={{ padding: '0 20px 20px' }}><button className="button primary" onClick={() => setConfirmation('submit')} disabled={busy}>{busy ? 'Submitting…' : 'Submit application for review'}</button></div>
          )}
          {error && <div className="form-error-banner" style={{ margin: '0 20px 20px' }}>{error}</div>}
          {confirmation && (
            <div className="confirmation-box" role="alertdialog" aria-modal="true">
              <strong>Submit application?</strong>
              <p>Are you sure you want to submit this application for HOD review? This cannot be undone from this screen.</p>
              <div className="form-actions">
                <button className="button outline" onClick={() => setConfirmation(null)} disabled={busy}>Cancel</button>
                <button className="button primary" onClick={async () => { setConfirmation(null); await submitApplication() }} disabled={busy}>Yes, submit for review</button>
              </div>
            </div>
          )}
        </section>
        <section className="panel">
          <div className="panel-heading"><h3>Approval trail</h3></div>
          <div className="detail-list">
            <div><span>HOD decision</span><strong>{current.hodApprovedBy ?? '—'}</strong></div>
            <div><span>HOD date</span><strong>{formatBcDate(current.hodApprovalDate)}</strong></div>
            <div><span>HOD comments</span><strong>{current.hodComments ?? '—'}</strong></div>
            <div><span>Dean decision</span><strong>{current.deanApprovedBy ?? '—'}</strong></div>
            <div><span>Dean date</span><strong>{formatBcDate(current.deanApprovalDate)}</strong></div>
            <div><span>Dean comments</span><strong>{current.deanComments ?? '—'}</strong></div>
            {current.rejectedBy && <div><span>Rejected by</span><strong>{current.rejectedBy}</strong></div>}
            {current.rejectionDate && <div><span>Rejection date</span><strong>{formatBcDate(current.rejectionDate)}</strong></div>}
            {current.rejectionReason && <div><span>Rejection reason</span><strong>{current.rejectionReason}</strong></div>}
          </div>
          {!decided && <p className="muted" style={{ padding: '0 20px 16px' }}>No decision has been recorded yet.</p>}
        </section>
      </div>
    </div>
  )
}

function ApplicationPaymentModal({ application, onClose, onUpdated }: { application: Application; onClose: () => void; onUpdated: () => void }) {
  const [paymentCode, setPaymentCode] = useState(application.paymentCode ?? '')
  const [paymentDate, setPaymentDate] = useState(toPaymentDateInput(application.paymentDate))
  const [paymentAmount, setPaymentAmount] = useState(application.paymentAmount ? String(application.paymentAmount) : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function confirm() {
    const amount = Number(paymentAmount)
    if (!paymentCode.trim() || !isRealDateInput(paymentDate) || !Number.isFinite(amount) || amount <= 0) {
      setError('Enter a valid payment code, a real payment date, and an amount greater than zero.')
      return
    }
    setError(null)
    setBusy(true)
    try {
      await api.applications.confirmPayment({ applicationNo: application.applicationNo.trim(), paymentCode: paymentCode.trim(), paymentDate, paymentAmount: amount })
      onUpdated()
      onClose()
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card payment-modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <p className="eyebrow">Application payment</p>
        <h2>Record application fee</h2>
        <p className="muted">{application.applicationNo} · {applicantName(application)}</p>
        <div className="form-grid two">
          <label className="form-field">Payment code *<input value={paymentCode} onChange={(e) => setPaymentCode(e.target.value)} placeholder="Receipt or transaction code" /></label>
          <label className="form-field">Payment date *<input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} /></label>
          <label className="form-field">Amount *<input type="number" min="0.01" step="0.01" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} placeholder="0.00" /></label>
        </div>
        {error && <div className="form-error-banner" role="alert">{error}</div>}
        <div className="form-actions">
          <button className="button outline" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="button primary" onClick={() => void confirm()} disabled={busy}>{busy ? 'Saving…' : 'Confirm payment'}</button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* New application                                                      */
/* ------------------------------------------------------------------ */

type NewApplicationForm = {
  firstName: string
  middleName: string
  lastName: string
  dateOfBirth: string
  gender: string
  nationalIdNo: string
  passportNo: string
  email: string
  phoneNo: string
  parentGuardianName: string
  parentGuardianPhone: string
  programmeCode: string
  academicYearCode: string
}

const emptyApplicationForm: NewApplicationForm = {
  firstName: '', middleName: '', lastName: '', dateOfBirth: '', gender: '', nationalIdNo: '',
  passportNo: '', email: '', phoneNo: '', parentGuardianName: '', parentGuardianPhone: '',
  programmeCode: '', academicYearCode: '',
}

const GENDERS = ['Male', 'Female', 'Other', 'Not Specified'] as const

/**
 * New application — the intake form for AL `CreateApplication` (codeunit 50153).
 *
 * The API does the writing; this form only collects what AL accepts and reports
 * what AL answers. The number is AL's (from the number series), never generated
 * here, and the record starts in Draft with the fee unpaid — so the screen shows
 * the created number rather than inventing a status.
 */
export function NewApplicationPage({ setPage }: PageProps) {
  const programmes = useApi(() => api.programmes.list({ top: 100 }), [])
  const academicYears = useApi(() => api.academicYears.list({ top: 100 }), [])

  const [form, setForm] = useState<NewApplicationForm>(emptyApplicationForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<{ applicationNo: string; submitted: boolean } | null>(null)

  const set = (key: keyof NewApplicationForm) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => setForm((current) => ({ ...current, [key]: e.target.value }))

  const optional = (value: string) => (value.trim() === '' ? undefined : value.trim())

  const save = async (alsoSubmit: boolean) => {
    setError(null)

    if (!form.firstName.trim() || !form.lastName.trim()) return setError('First name and last name are required.')
    if (!form.programmeCode.trim()) return setError('A programme code is required.')
    if (!form.academicYearCode.trim()) return setError('An academic year code is required.')

    setSaving(true)
    try {
      const result = await api.applications.create({
        firstName: form.firstName.trim(),
        middleName: optional(form.middleName),
        lastName: form.lastName.trim(),
        dateOfBirth: optional(form.dateOfBirth),
        gender: form.gender === '' ? undefined : (form.gender as ApplicationInput['gender']),
        nationalIdNo: optional(form.nationalIdNo),
        passportNo: optional(form.passportNo),
        email: optional(form.email),
        phoneNo: optional(form.phoneNo),
        parentGuardianName: optional(form.parentGuardianName),
        parentGuardianPhone: optional(form.parentGuardianPhone),
        programmeCode: form.programmeCode.trim(),
        academicYearCode: form.academicYearCode.trim(),
      })

      if (alsoSubmit) await api.applications.submit(result.applicationNo)
      setCreated({ applicationNo: result.applicationNo, submitted: alsoSubmit })
      setForm(emptyApplicationForm)
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (created) {
    return (
      <TablePage eyebrow="Admissions / Applications" title="Application created" subtitle={`Business Central assigned application number ${created.applicationNo}.`}>
        <div className="form-main">
          <div className="success-banner">
            <Check />
            Application <strong>{created.applicationNo}</strong> was created in Business Central{created.submitted ? ' and submitted for review' : ' as a Draft'}. The application fee is unpaid until Finance posts it.
          </div>
          <div className="form-actions">
            <button className="button outline" onClick={() => setPage('Applications')}>View applications</button>
            {!created.submitted && (
              <button
                className="button primary"
                disabled={saving}
                onClick={async () => {
                  setSaving(true)
                  setError(null)
                  try {
                    await api.applications.submit(created.applicationNo)
                    setCreated({ applicationNo: created.applicationNo, submitted: true })
                  } catch (err) {
                    setError(apiErrorMessage(err))
                  } finally {
                    setSaving(false)
                  }
                }}
              >
                Submit for review
              </button>
            )}
            <button className="button outline" onClick={() => { setCreated(null); setError(null) }}>Create another</button>
          </div>
          {error && <div className="form-error-banner" role="alert">{error}</div>}
        </div>
      </TablePage>
    )
  }

  const programmeCodes = programmes.data?.items.map((p) => p.code) ?? []
  const academicYearCodes = academicYears.data?.items.map((y) => y.code) ?? []

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Admissions / Applications</p>
          <h2>New application</h2>
          <p className="muted">Creates a Draft application in Business Central through codeunit 50153.</p>
        </div>
        <button className="button outline" onClick={() => setPage('Applications')}>Cancel</button>
      </div>

      <div className="form-layout">
        <div className="form-main">
          {error && <div className="form-error-banner" role="alert">{error}</div>}

          <section className="panel form-panel">
            <div className="form-section">
              <h3>Personal information</h3>
              <p className="muted">Enter the applicant&apos;s details as they appear on official documents.</p>
              <div className="form-grid three">
                <label>First name *<input value={form.firstName} onChange={set('firstName')} maxLength={50} /></label>
                <label>Middle name<input value={form.middleName} onChange={set('middleName')} maxLength={50} /></label>
                <label>Last name *<input value={form.lastName} onChange={set('lastName')} maxLength={50} /></label>
                <label>Date of birth<input type="date" value={form.dateOfBirth} onChange={set('dateOfBirth')} /></label>
                <label>
                  Gender
                  <select value={form.gender} onChange={set('gender')}>
                    <option value="">Not specified</option>
                    {GENDERS.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </label>
                <label>National ID<input value={form.nationalIdNo} onChange={set('nationalIdNo')} maxLength={20} /></label>
                <label>Passport no.<input value={form.passportNo} onChange={set('passportNo')} maxLength={20} /></label>
              </div>
            </div>

            <div className="form-section">
              <h3>Contact information</h3>
              <div className="form-grid two">
                <label>Email address<input type="email" value={form.email} onChange={set('email')} placeholder="applicant@example.com" maxLength={80} /></label>
                <label>Phone number<input value={form.phoneNo} onChange={set('phoneNo')} placeholder="+254 700 000 000" maxLength={30} /></label>
                <label>Parent / guardian name<input value={form.parentGuardianName} onChange={set('parentGuardianName')} maxLength={100} /></label>
                <label>Parent / guardian phone<input value={form.parentGuardianPhone} onChange={set('parentGuardianPhone')} maxLength={30} /></label>
              </div>
            </div>

            <div className="form-section">
              <h3>Programme selection</h3>
              <p className="muted">Codes are validated by Business Central; the lists below come from the AL API pages.</p>
              <div className="form-grid two">
                <label>
                  Programme code *
                  <input list="programme-codes" value={form.programmeCode} onChange={set('programmeCode')} maxLength={10} placeholder="e.g. BSC-CS" />
                  <datalist id="programme-codes">
                    {programmeCodes.map((code) => <option key={code} value={code} />)}
                  </datalist>
                </label>
                <label>
                  Academic year code *
                  <input list="academic-year-codes" value={form.academicYearCode} onChange={set('academicYearCode')} maxLength={10} placeholder="e.g. 2026/27" />
                  <datalist id="academic-year-codes">
                    {academicYearCodes.map((code) => <option key={code} value={code} />)}
                  </datalist>
                </label>
              </div>
              {programmes.status === 'ready' && programmeCodes.length === 0 && (
                <p className="muted">No programmes exist in Business Central yet — add one under Academic Setup first, or type the code AL expects.</p>
              )}
              {academicYears.status === 'ready' && academicYearCodes.length === 0 && (
                <p className="muted">No academic years exist in Business Central yet — add one under Academic Setup first, or type the code AL expects.</p>
              )}
            </div>

            <div className="form-actions">
              <button className="button outline" disabled={saving} onClick={() => save(false)}>
                {saving ? 'Saving…' : 'Save as draft'}
              </button>
              <button className="button primary" disabled={saving} onClick={() => save(true)}>
                {saving ? 'Saving…' : 'Create & submit'} <ArrowUp />
              </button>
            </div>
          </section>
        </div>

        <aside className="form-aside">
          <div className="panel info-panel">
            <AlertCircle />
            <div>
              <strong>What Business Central does</strong>
              <p>
                <code>CreateApplication</code> assigns the number from the AL number series and leaves the
                application in <strong>Draft</strong> with the fee unpaid. <code>SubmitApplication</code> is a
                separate AL operation and only accepts a Draft.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Admitted students                                                    */
/* ------------------------------------------------------------------ */

export function StudentsPage({ role }: PageProps) {
  // Business Central is the source. The admission record supplies the programme and
  // year; the standard Customer behind it supplies identity and contact details, so
  // the screen never keeps a second copy of a person's name.
  const { status, data, error, reload } = useApi(() => api.students.list({ top: 100 }), [])
  const rows = data?.items ?? []
  const [viewing, setViewing] = useState<ApiStudent | null>(null)

  // Dean-approved applications await the Registrar's admission step. That step
  // changes the Customer to Admitted and generates the admission letter.
  const candidatesQuery = useApi(() => api.applications.list({ status: 'Approved', top: 100 }), [])
  // The API applies the status filter in Business Central; re-checking here means an
  // ineligible record can never be offered a button, and an already-approved
  // application (and therefore an already-admitted student) can never be admitted twice.
  const candidates = (candidatesQuery.data?.items ?? []).filter((application) => application.status === 'Approved' && !application.admissionLetterIssued)

  const canAdmit = role === 'Registrar'
  const [admitOpen, setAdmitOpen] = useState(false)
  const [admitting, setAdmitting] = useState<string | null>(null)
  const [admitError, setAdmitError] = useState<string | null>(null)
  const [admitNotice, setAdmitNotice] = useState<string | null>(null)

  const programmeOptions = Array.from(
    new Set(rows.map((student) => student.programmeCode).filter((code): code is string => Boolean(code))),
  )

  /**
   * The Registrar admits one Dean-approved application. AL changes the Customer
   * status from Pending Admission to Admitted and records the generated letter.
   */
  async function admit(application: Application) {
    setAdmitting(application.applicationNo)
    setAdmitError(null)
    setAdmitNotice(null)

    try {
      await api.applications.issueAdmissionLetter(application.applicationNo)

      setAdmitNotice(
        `${[application.firstName, application.middleName, application.lastName].filter(Boolean).join(' ')} was admitted. ` +
          'The admission letter was generated and is awaiting VC signature.',
      )
      setAdmitOpen(false)
      reload()
      candidatesQuery.reload()
    } catch (err) {
      setAdmitError(apiErrorMessage(err))
    } finally {
      setAdmitting(null)
    }
  }

  return (
    <TablePage
      eyebrow="Registry"
      title="Admitted students"
      subtitle={
        status === 'ready'
          ? rows.length + ' admitted student records from Business Central.'
          : 'Admitted students are read from Business Central.'
      }
      action={
        canAdmit ? (
          <button
            className="button primary"
            onClick={() => { setAdmitOpen(true); setAdmitError(null); candidatesQuery.reload() }}
          >
            <Plus /> Admit student
          </button>
        ) : undefined
      }
    >
      {admitNotice && <div className="success-banner inline-banner" role="status"><Check /> {admitNotice}</div>}
      <RecordTable
        rows={rows}
        keyOf={(s) => s.no}
        searchPlaceholder="Search by name, admission no. or program…"
        searchOf={(s) => [s.no, s.firstName, s.middleName, s.lastName, s.customer?.name, s.programmeCode]
          .filter(Boolean)
          .join(' ')}
        exportName="admitted-students"
        loading={status === 'loading'}
        error={status === 'error' ? apiErrorMessage(error) : undefined}
        onRetry={reload}
        emptyLabel="No student records exist in Business Central yet. A student record appears after the Dean approves an application."
        filters={[
          {
            ariaLabel: 'Filter by program',
            options: statusOptions(programmeOptions, 'All programs'),
            predicate: (s, v) => v.startsWith('All') || s.programmeCode === v,
          },
          {
            ariaLabel: 'Filter by academic year',
            options: statusOptions(
              Array.from(new Set(rows.map((s) => s.academicYearCode).filter((y): y is string => Boolean(y)))),
              'All academic years',
            ),
            predicate: (s, v) => v.startsWith('All') || s.academicYearCode === v,
          },
          {
            ariaLabel: 'Filter by status',
            options: statusOptions(['Active', 'Blocked'], 'All statuses'),
            predicate: (s, v) => v.startsWith('All') || (v === 'Blocked' ? s.blocked : !s.blocked),
          },
        ]}
        columns={[
          { label: 'Admission no.', text: (s) => s.no, render: (s: ApiStudent) => <strong>{s.no}</strong> },
          {
            label: 'Student',
            text: (s) => (s.customer?.name ?? s.firstName + ' ' + s.lastName),
            render: (s: ApiStudent) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(s.customer?.name ?? s.firstName + ' ' + s.lastName)}</div>
                <div>
                  <strong>{s.customer?.name ?? s.firstName + ' ' + s.lastName}</strong>
                  <span>{s.customer?.email || s.email || '—'}</span>
                </div>
              </div>
            ),
          },
          {
            label: 'Program',
            text: (s) => s.programmeCode ?? '—',
            render: (s: ApiStudent) => s.programmeCode ?? '—',
          },
          {
            label: 'Academic year',
            text: (s) => s.academicYearCode ?? '—',
            render: (s: ApiStudent) => <span>{s.academicYearCode ?? '—'}<span className="cell-sub">{s.customerNo ?? ''}</span></span>,
          },
          {
            label: 'Admitted',
            text: (s) => s.admissionDate ?? '—',
            render: (s: ApiStudent) => s.admissionDate ?? '—',
          },
          {
            label: 'Status',
            text: (s) => (s.blocked ? 'Blocked' : s.admissionStatus ?? '—'),
            render: (s: ApiStudent) => (
              <Badge tone={s.blocked ? 'red' : s.admissionStatus === 'Admitted' ? 'green' : 'amber'}>{s.blocked ? 'Blocked' : s.admissionStatus ?? '—'}</Badge>
            ),
          },
          {
            label: 'Actions',
            text: () => 'View',
            render: (s: ApiStudent) => (
              <button className="view-button" onClick={() => setViewing(s)}>View profile</button>
            ),
          },
        ]}
      />
      {viewing && (
        <StudentRecordModal
          student={viewing}
          role={role}
          onAdmit={() => { setViewing(null); setAdmitOpen(true); setAdmitError(null); candidatesQuery.reload() }}
          onClose={() => setViewing(null)}
        />
      )}

      {admitOpen && (
        <div className="modal-backdrop" onClick={() => setAdmitOpen(false)} role="dialog" aria-modal="true">
          <div className="modal-card wide admission-queue" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setAdmitOpen(false)} aria-label="Close">×</button>
            <div className="modal-kicker"><GraduationCap /> Registry · admission queue</div>
            <div className="modal-title-row"><div><h2>Admit a student</h2><p>Select a Dean-approved applicant to create the admission letter.</p></div><Badge tone="amber">Registrar only</Badge></div>

            <div className="admission-flow-note">
              <div><strong>1</strong><span>Confirm admission</span></div>
              <div><strong>2</strong><span>Generate letter</span></div>
              <div><strong>3</strong><span>Await VC signature</span></div>
            </div>

            {admitError && <div className="form-error-banner" role="alert">{admitError}</div>}

            {candidatesQuery.status === 'loading' && <p className="muted">Loading eligible applications…</p>}
            {candidatesQuery.status === 'error' && (
              <div className="form-error-banner" role="alert">
                {apiErrorMessage(candidatesQuery.error)}{' '}
                <button className="link-button" onClick={candidatesQuery.reload}>Retry</button>
              </div>
            )}

            {candidatesQuery.status === 'ready' && candidates.length === 0 && (
              <div className="empty-state">
                <div className="empty-icon"><ClipboardCheck /></div>
                <h3>No applications are awaiting admission</h3>
                <p>An application appears here once the Dean has approved it.</p>
              </div>
            )}

            {candidates.length > 0 && (
              <div className="settings-list">
                {candidates.map((application) => {
                  const name = [application.firstName, application.middleName, application.lastName]
                    .filter(Boolean)
                    .join(' ')
                  const feeCleared =
                    application.applicationFeeStatus === 'Paid' || application.applicationFeeStatus === 'Waived'

                  return (
                    <div className="settings-row" key={application.applicationNo}>
                      <div>
                        <strong>{name || application.applicationNo}</strong>
                        <p className="muted">
                          {application.applicationNo} · {application.programmeCode ?? 'no programme'} ·{' '}
                          {application.academicYearCode ?? 'no academic year'}
                        </p>
                        <Badge tone={feeCleared ? 'green' : 'amber'}>
                          {application.applicationFeeStatus ?? 'Fee status unknown'}
                        </Badge>
                      </div>
                      <button
                        className="button primary"
                        disabled={admitting !== null || !feeCleared}
                        title={feeCleared ? 'Admit this applicant' : 'The application fee must be paid or waived before admission'}
                        onClick={() => admit(application)}
                      >
                        {admitting === application.applicationNo ? 'Generating…' : 'Admit & generate letter'}
                      </button>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="status-actions">
              <button className="button outline" onClick={() => setAdmitOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </TablePage>
  )
}

/** One student as Business Central stores it: admission record + Customer. */
function StudentRecordModal({ student, role, onAdmit, onClose }: { student: ApiStudent; role: Role; onAdmit: () => void; onClose: () => void }) {
  const displayName = student.customer?.name ?? `${student.firstName} ${student.lastName}`
  const admissionStatus = student.admissionStatus ?? 'Admitted'

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card wide student-profile" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <div className="student-profile-head">
          <div className="profile-avatar">{initials(displayName)}</div>
          <div><div className="modal-kicker">Student profile</div><h2>{displayName}</h2><p>{student.no} · {student.programmeCode ?? 'No programme assigned'}</p></div>
          <Badge tone={student.blocked ? 'red' : 'green'}>{student.blocked ? 'Blocked' : admissionStatus}</Badge>
        </div>
        <div className="profile-status-card"><FileSignature /><div><strong>Admission letter</strong><span>{admissionStatus === 'Letter Signed' ? 'Signed by the Vice-Chancellor' : 'Awaiting VC signature'}</span></div></div>
        <div className="modal-section-label">Student details</div>
        <div className="detail-list reg-detail profile-details">
          <div><span>Email</span><strong>{student.customer?.email || student.email || '—'}</strong></div>
          <div><span>Phone</span><strong>{student.customer?.phoneNo || student.phoneNo || '—'}</strong></div>
          <div><span>Customer No.</span><strong>{student.customerNo ?? '—'}</strong></div>
          <div><span>Academic year</span><strong>{student.academicYearCode ?? '—'}</strong></div>
          <div><span>Application No.</span><strong>{student.applicationNo ?? '—'}</strong></div>
          <div><span>Admission date</span><strong>{student.admissionDate ?? '—'}</strong></div>
          <div><span>Account blocked</span><strong>{student.blocked ? 'Yes' : 'No'}</strong></div>
        </div>
        {role === 'Registrar' && <div className="registrar-action-card"><div><strong>Registrar actions</strong><span>Admit another Dean-approved applicant and send the letter for VC signature.</span></div><button className="button primary" onClick={onAdmit}><Plus /> Admit student</button></div>}
        <div className="status-actions">
          <button className="button outline" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}

export function LecturersPage({ role }: PageProps) {
  // There is no lecturer object in the API or in the AL extension (no lecturer
  // role, no table, no endpoint), so this screen lists nothing rather than people
  // who do not exist in Business Central.
  const rows: typeof lecturers = []
  const [viewing, setViewing] = useState<string | null>(null)
  return (
    <TablePage eyebrow="Academic setup" title="Lecturers" subtitle="Lecturer records are not available from Business Central.">
      <RecordTable
        rows={rows}
        emptyLabel="No lecturer source exists yet. The API and the AL extension have no lecturer object or endpoint."
        keyOf={(l) => l.staffNo}
        searchPlaceholder="Search by name, staff no. or department…"
        searchOf={(l) => `${l.name} ${l.staffNo} ${l.department} ${l.designation}`}
        exportName="lecturers"
        filters={[
          { ariaLabel: 'Filter by department', options: statusOptions(['School of Computing', 'School of Business', 'School of Nursing', 'School of Agriculture', 'School of Law'], 'All departments'), predicate: (l, v) => v.startsWith('All') || l.department === v },
          { ariaLabel: 'Filter by designation', options: statusOptions(['Professor', 'Associate Professor', 'Senior Lecturer', 'Lecturer', 'Assistant Lecturer'], 'All designations'), predicate: (l, v) => v.startsWith('All') || l.designation === v },
          { ariaLabel: 'Filter by status', options: statusOptions(['Active', 'Inactive'], 'All statuses'), predicate: (l, v) => v.startsWith('All') || l.status === v },
        ]}
        columns={[
          { label: 'Staff no.', text: (l) => l.staffNo, render: (l) => <strong>{l.staffNo}</strong> },
          {
            label: 'Lecturer', text: (l) => l.name, render: (l) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(l.name)}</div>
                <div><strong>{l.name}</strong><span>{l.email}</span></div>
              </div>
            ),
          },
          { label: 'Designation', text: (l) => l.designation, render: (l) => l.designation },
          { label: 'Department', text: (l) => l.department, render: (l) => l.department },
          { label: 'Units', text: (l) => String(l.unitsAssigned), render: (l) => <span>{l.unitsAssigned} units<span className="cell-sub">{l.studentsTaught} students</span></span> },
          { label: 'Status', text: (l) => l.status, render: (l) => <Badge tone={l.status === 'Active' ? 'green' : 'neutral'}>{l.status}</Badge> },
          {
            label: 'Actions', text: () => 'View', render: (l) => (
              <button className="view-button" onClick={() => setViewing(l.staffNo)}>View profile</button>
            ),
          },
        ]}
      />
      {viewing && <LecturerProfileModal staffNo={viewing} onClose={() => setViewing(null)} />}
    </TablePage>
  )
}

/* ------------------------------------------------------------------ */
/* Programs                                                             */
/* ------------------------------------------------------------------ */

export function ProgramsPage({ role }: PageProps) {
  // Programmes come from AL API page 50183. Fields the mock showed that AL does not
  // keep (department, faculty, duration, enrolment) are gone rather than left blank.
  const { status, data, error, reload } = useApi(() => api.programmes.list({ top: 100 }), [])
  const rows = data?.items ?? []
  const [adding, setAdding] = useState(false)
  const canManage = role === 'System Administrator' || role === 'Registrar'
  const actions = useAcademicActions<Programme>('programme', (code) => api.programmes.delete(code), reload)

  return (
    <TablePage
      eyebrow="Academic setup"
      title="Programs"
      subtitle="Programs as stored in Business Central."
      action={canManage ? <button className="button primary" onClick={() => setAdding(true)}><Plus /> Add program</button> : undefined}
    >
      {actions.actionError && <div className="form-error-banner" role="alert">{actions.actionError}</div>}
      <RecordTable
        rows={rows}
        loading={status === 'loading'}
        error={status === 'error' ? apiErrorMessage(error) : null}
        onRetry={reload}
        keyOf={(p) => p.code}
        searchPlaceholder="Search by program name or code…"
        searchOf={(p) => `${p.name} ${p.code} ${p.qualificationLevel ?? ''}`}
        exportName="programs"
        emptyLabel="No programs are defined in Business Central yet."
        filters={[
          {
            ariaLabel: 'Filter by status',
            options: statusOptions(['Active', 'Blocked'], 'All statuses'),
            predicate: (p, v) => v.startsWith('All') || (v === 'Blocked' ? p.blocked : !p.blocked),
          },
        ]}
        columns={[
          { label: 'Code', text: (p) => p.code, render: (p) => <strong>{p.code}</strong> },
          { label: 'Program', text: (p) => p.name, render: (p) => p.name },
          { label: 'Level', text: (p) => p.qualificationLevel ?? '', render: (p) => p.qualificationLevel ?? '—' },
          { label: 'Stages', text: (p) => String(p.noOfStages), render: (p) => p.noOfStages },
          { label: 'Upfront %', text: (p) => String(p.upfrontPaymentPct), render: (p) => p.upfrontPaymentPct },
          {
            label: 'Status',
            text: (p) => (p.blocked ? 'Blocked' : 'Active'),
            render: (p) => <Badge tone={p.blocked ? 'red' : 'green'}>{p.blocked ? 'Blocked' : 'Active'}</Badge>,
          },
          AcademicActionsColumn<Programme>({
            canManage,
            busy: actions.deleting,
            onView: actions.setViewing,
            onEdit: actions.setEditing,
            onDelete: actions.remove,
          }),
        ]}
      />
      {adding && (
        <AddProgrammeModal onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload() }} />
      )}
      {actions.editing && (
        <AddProgrammeModal
          programme={actions.editing}
          onClose={() => actions.setEditing(null)}
          onSaved={() => { actions.setEditing(null); reload() }}
        />
      )}
      {actions.viewing && (
        <RecordDetailsModal
          title="Programme details"
          onClose={() => actions.setViewing(null)}
          details={[
            { label: 'Code', value: actions.viewing.code },
            { label: 'Name', value: actions.viewing.name },
            { label: 'Qualification level', value: actions.viewing.qualificationLevel ?? '' },
            { label: 'Stages', value: String(actions.viewing.noOfStages) },
            { label: 'Upfront payment', value: `${actions.viewing.upfrontPaymentPct}%` },
            { label: 'Status', value: actions.viewing.blocked ? 'Blocked' : 'Active' },
          ]}
        />
      )}
    </TablePage>
  )
}

/**
 * Adds or edits a programme through AL API page 50183.
 *
 * Only the fields the page actually stores are offered. `code` is required and
 * capped at 10 characters by BC; the rest are optional because AL applies its own
 * defaults (blocked flag, stage count, upfront percentage).
 */
function AddProgrammeModal({
  onClose,
  onSaved,
  programme,
}: {
  onClose: () => void
  onSaved: () => void
  programme?: Programme
}) {
  const [code, setCode] = useState(programme?.code ?? '')
  const [name, setName] = useState(programme?.name ?? '')
  const [level, setLevel] = useState(programme?.qualificationLevel ?? '')
  const [stages, setStages] = useState(programme ? String(programme.noOfStages) : '')
  const [upfront, setUpfront] = useState(programme ? String(programme.upfrontPaymentPct) : '')
  const [blocked, setBlocked] = useState(programme?.blocked ?? false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    if (!code.trim()) return setError('A programme code is required.')
    setSaving(true)
    setError(null)
    try {
      if (programme) {
        await api.programmes.update(programme.code, {
          name: name.trim(),
          qualificationLevel: level || null,
          noOfStages: Number(stages),
          upfrontPaymentPct: Number(upfront),
          blocked,
        })
      } else {
        await api.programmes.create({
          code: code.trim(),
          name: name.trim() === '' ? undefined : name.trim(),
          qualificationLevel: level === '' ? undefined : level,
          noOfStages: stages === '' ? undefined : Number(stages),
          upfrontPaymentPct: upfront === '' ? undefined : Number(upfront),
          blocked,
        })
      }
      onSaved()
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormModal title={programme ? 'Edit programme' : 'Add programme'} submitLabel={programme ? 'Save changes' : 'Create programme'} onClose={onClose} onSubmit={save} saving={saving} error={error}>
      <label className="field"><span className="field-label">Code *</span><input value={code} onChange={(e) => setCode(e.target.value)} maxLength={10} placeholder="e.g. BSC-CS" disabled={Boolean(programme)} /></label>
      <label className="field"><span className="field-label">Name</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} /></label>
      <label className="field">
        <span className="field-label">Qualification level</span>
        <select value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="">Let Business Central decide</option>
          {QUALIFICATION_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </label>
      <div className="form-grid two">
        <label>Stages<input type="number" min={1} max={20} value={stages} onChange={(e) => setStages(e.target.value)} /></label>
        <label>Upfront payment %<input type="number" min={0} max={100} value={upfront} onChange={(e) => setUpfront(e.target.value)} /></label>
      </div>
      <label className="field checkbox-field"><input type="checkbox" checked={blocked} onChange={(e) => setBlocked(e.target.checked)} /> <span>Blocked</span></label>
    </FormModal>
  )
}

/** Enum "CHU Qualification Level" (50105). */
const QUALIFICATION_LEVELS = ['Certificate', 'Diploma', 'Degree', 'Masters', 'Doctorate'] as const

/** Shared modal shell for the academic-setup create forms. */
function FormModal({
  title, submitLabel, onClose, onSubmit, saving, error, children,
}: {
  title: string
  submitLabel: string
  onClose: () => void
  onSubmit: () => void
  saving: boolean
  error: string | null
  children: React.ReactNode
}) {
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <h2>{title}</h2>
        {error && <div className="form-error-banner" role="alert">{error}</div>}
        <form className="auth-form" onSubmit={(e) => { e.preventDefault(); onSubmit() }} noValidate>
          {children}
          <div className="status-actions">
            <button type="button" className="button outline" onClick={onClose}>Cancel</button>
            <button type="submit" className="button primary" disabled={saving}>{saving ? 'Saving…' : submitLabel}</button>
          </div>
        </form>
      </div>
    </div>
  )
}

function useAcademicActions<Row extends { code: string }>(
  label: string,
  deleteRecord: (code: string) => Promise<void>,
  reload: () => void,
) {
  const [viewing, setViewing] = useState<Row | null>(null)
  const [editing, setEditing] = useState<Row | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const remove = async (row: Row) => {
    if (!window.confirm(`Delete ${label} "${row.code}"? This cannot be undone.`)) return
    setActionError(null)
    setDeleting(true)
    try {
      await deleteRecord(row.code)
      reload()
    } catch (error) {
      setActionError(apiErrorMessage(error))
    } finally {
      setDeleting(false)
    }
  }

  return { viewing, setViewing, editing, setEditing, actionError, deleting, remove }
}

function AcademicActionsColumn<Row>({
  canManage,
  busy,
  onView,
  onEdit,
  onDelete,
}: {
  canManage: boolean
  busy: boolean
  onView: (row: Row) => void
  onEdit: (row: Row) => void
  onDelete: (row: Row) => void
}): Column<Row> {
  return {
    label: 'Actions',
    exportable: false,
    text: () => canManage ? 'View Edit Delete' : 'View',
    render: (row) => (
      <AcademicRecordActionsMenu
        canManage={canManage}
        busy={busy}
        onView={() => onView(row)}
        onEdit={() => onEdit(row)}
        onDelete={() => onDelete(row)}
      />
    ),
  }
}

function AcademicRecordActionsMenu({
  canManage,
  busy,
  onView,
  onEdit,
  onDelete,
}: {
  canManage: boolean
  busy: boolean
  onView: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const closeOnOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  const selectAction = (action: () => void) => {
    setOpen(false)
    action()
  }

  return (
    <div className="record-actions-menu" ref={menuRef}>
      <button
        type="button"
        className="record-actions-trigger"
        aria-label="Record actions"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <MoreVertical aria-hidden="true" />
      </button>
      {open && (
        <div className="record-actions-popover" role="menu">
          <button type="button" role="menuitem" onClick={() => selectAction(onView)}>
            <Eye aria-hidden="true" /> View
          </button>
          {canManage && <>
            <button type="button" role="menuitem" onClick={() => selectAction(onEdit)}>
              <Pencil aria-hidden="true" /> Edit
            </button>
            <button
              type="button"
              role="menuitem"
              className="danger"
              disabled={busy}
              onClick={() => selectAction(onDelete)}
            >
              <Trash2 aria-hidden="true" /> Delete
            </button>
          </>}
        </div>
      )}
    </div>
  )
}

function RecordDetailsModal({
  title,
  details,
  onClose,
}: {
  title: string
  details: { label: string; value: string }[]
  onClose: () => void
}) {
  return (
    <FormModal title={title} submitLabel="Close" onClose={onClose} onSubmit={onClose} saving={false} error={null}>
      <dl className="record-details">
        {details.map((detail) => (
          <div key={detail.label}>
            <dt>{detail.label}</dt>
            <dd>{detail.value || '—'}</dd>
          </div>
        ))}
      </dl>
    </FormModal>
  )
}

/* ------------------------------------------------------------------ */
/* Program units                                                        */
/* ------------------------------------------------------------------ */

export function UnitsPage({ role }: PageProps) {
  // Units come from AL API page 50186. Programme allocation and lecturer assignment
  // are not on that page, so those columns are gone instead of being invented.
  const { status, data, error, reload } = useApi(() => api.units.list({ top: 100 }), [])
  const rows = data?.items ?? []
  const [adding, setAdding] = useState(false)
  const canManage = role === 'System Administrator' || role === 'Registrar'
  const actions = useAcademicActions<Unit>('unit', (code) => api.units.delete(code), reload)

  return (
    <TablePage
      eyebrow="Academic setup"
      title="Program units"
      subtitle="Units as stored in Business Central."
      action={canManage ? <button className="button primary" onClick={() => setAdding(true)}><Plus /> Add unit</button> : undefined}
    >
      {actions.actionError && <div className="form-error-banner" role="alert">{actions.actionError}</div>}
      <RecordTable
        rows={rows}
        loading={status === 'loading'}
        error={status === 'error' ? apiErrorMessage(error) : null}
        onRetry={reload}
        keyOf={(u) => u.code}
        searchPlaceholder="Search by unit code or title…"
        searchOf={(u) => `${u.code} ${u.name}`}
        exportName="program-units"
        emptyLabel="No units are defined in Business Central yet."
        filters={[
          {
            ariaLabel: 'Filter by status',
            options: statusOptions(['Active', 'Blocked'], 'All statuses'),
            predicate: (u, v) => v.startsWith('All') || (v === 'Blocked' ? u.blocked : !u.blocked),
          },
        ]}
        columns={[
          { label: 'Code', text: (u) => u.code, render: (u) => <strong>{u.code}</strong> },
          { label: 'Unit title', text: (u) => u.name, render: (u) => <strong>{u.name}</strong> },
          { label: 'Credit hours', text: (u) => String(u.creditHours), render: (u) => u.creditHours },
          {
            label: 'Status',
            text: (u) => (u.blocked ? 'Blocked' : 'Active'),
            render: (u) => <Badge tone={u.blocked ? 'red' : 'green'}>{u.blocked ? 'Blocked' : 'Active'}</Badge>,
          },
          AcademicActionsColumn<Unit>({
            canManage,
            busy: actions.deleting,
            onView: actions.setViewing,
            onEdit: actions.setEditing,
            onDelete: actions.remove,
          }),
        ]}
      />
      {adding && (
        <AddUnitModal onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload() }} />
      )}
      {actions.editing && (
        <AddUnitModal
          unit={actions.editing}
          onClose={() => actions.setEditing(null)}
          onSaved={() => { actions.setEditing(null); reload() }}
        />
      )}
      {actions.viewing && (
        <RecordDetailsModal
          title="Unit details"
          onClose={() => actions.setViewing(null)}
          details={[
            { label: 'Code', value: actions.viewing.code },
            { label: 'Unit title', value: actions.viewing.name },
            { label: 'Credit hours', value: String(actions.viewing.creditHours) },
            { label: 'Status', value: actions.viewing.blocked ? 'Blocked' : 'Active' },
          ]}
        />
      )}
    </TablePage>
  )
}

/**
 * Adds or edits a unit through AL API page 50186.
 *
 * `creditHours` accepts fractional values because AL stores it as a Decimal
 * (1.5 is a real allocation); the field is a number input, never an integer one.
 */
function AddUnitModal({
  onClose,
  onSaved,
  unit,
}: {
  onClose: () => void
  onSaved: () => void
  unit?: Unit
}) {
  const [code, setCode] = useState(unit?.code ?? '')
  const [name, setName] = useState(unit?.name ?? '')
  const [creditHours, setCreditHours] = useState(unit ? String(unit.creditHours) : '')
  const [blocked, setBlocked] = useState(unit?.blocked ?? false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    if (!code.trim()) return setError('A unit code is required.')
    setSaving(true)
    setError(null)
    try {
      if (unit) {
        await api.units.update(unit.code, {
          name: name.trim(),
          creditHours: Number(creditHours),
          blocked,
        })
      } else {
        await api.units.create({
          code: code.trim(),
          name: name.trim() === '' ? undefined : name.trim(),
          creditHours: creditHours === '' ? undefined : Number(creditHours),
          blocked,
        })
      }
      onSaved()
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormModal title={unit ? 'Edit unit' : 'Add unit'} submitLabel={unit ? 'Save changes' : 'Create unit'} onClose={onClose} onSubmit={save} saving={saving} error={error}>
      <label className="field"><span className="field-label">Code *</span><input value={code} onChange={(e) => setCode(e.target.value)} maxLength={10} placeholder="e.g. CSC101" disabled={Boolean(unit)} /></label>
      <label className="field"><span className="field-label">Unit title</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} /></label>
      <label className="field"><span className="field-label">Credit hours</span><input type="number" min={0} max={100} step="0.5" value={creditHours} onChange={(e) => setCreditHours(e.target.value)} /></label>
      <label className="field checkbox-field"><input type="checkbox" checked={blocked} onChange={(e) => setBlocked(e.target.checked)} /> <span>Blocked</span></label>
    </FormModal>
  )
}

/* ------------------------------------------------------------------ */
/* Academic years & semesters                                           */
/* ------------------------------------------------------------------ */

/**
 * Formats a Business Central ISO date (YYYY-MM-DD) without shifting the day.
 *
 * `new Date('2026-01-05')` is parsed as UTC midnight, so in any timezone behind
 * UTC it would render as 4 January. The parts are therefore built explicitly and
 * formatted in UTC.
 */
function formatBcDate(value: string | null): string {
  if (!value) return '—'

  const [year, month, day] = value.split('-').map(Number)
  if (!year || year < 1900 || !month || !day) return '—'

  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function isRealDateInput(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return year >= 1900 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function toPaymentDateInput(value: string | null): string {
  return value && isRealDateInput(value) ? value : new Date().toISOString().slice(0, 10)
}

/**
 * Academic years — the first screen connected to Business Central.
 *
 * It reads AL API page 50184 through `GET /api/v1/academic-years`, so the rows are
 * what the university has actually stored. The columns the mock showed that AL
 * does not keep (semester count, intakes, the open/planned flag) are gone rather
 * than left permanently empty; they are recorded in the parity matrix as AL gaps.
 */
export function AcademicYearsPage({ role }: PageProps) {
  const { status, data, error, reload } = useApi(() => api.academicYears.list({ top: 100 }), [])

  const rows = data?.items ?? []
  const page = data?.page
  const [adding, setAdding] = useState(false)
  const canManage = role === 'System Administrator' || role === 'Registrar'
  const actions = useAcademicActions<AcademicYear>(
    'academic year',
    (code) => api.academicYears.delete(code),
    reload,
  )

  // The list endpoint caps a single request at 100 records. Saying so is honest;
  // the Phase 3 paging rework replaces this note with real server-side paging.
  const footerNote = page?.hasMore
    ? `Showing the first ${rows.length} academic years. More exist in Business Central — server-side paging arrives with the Phase 3 list rework.`
    : page?.truncated
      ? 'This result was truncated by the API\u2019s Business Central page cap and may be incomplete.'
      : undefined

  return (
    <TablePage
      eyebrow="Academic setup"
      title="Academic years"
      subtitle="Academic years as stored in Business Central."
      action={canManage ? <button className="button primary" onClick={() => setAdding(true)}><Plus /> Add academic year</button> : undefined}
    >
      {actions.actionError && <div className="form-error-banner" role="alert">{actions.actionError}</div>}
      <RecordTable
        rows={rows}
        loading={status === 'loading'}
        error={status === 'error' ? apiErrorMessage(error) : null}
        onRetry={reload}
        keyOf={(y) => y.code}
        searchPlaceholder="Search by code or description…"
        searchOf={(y) => `${y.code} ${y.description ?? ''}`}
        exportName="academic-years"
        emptyLabel="No academic years are defined in Business Central yet."
        footerNote={footerNote}
        columns={[
          { label: 'Code', text: (y) => y.code, render: (y) => <strong>{y.code}</strong> },
          {
            label: 'Description',
            text: (y) => y.description ?? '',
            render: (y) => y.description || <span className="cell-sub">—</span>,
          },
          { label: 'Starts', text: (y) => y.startDate ?? '', render: (y) => formatBcDate(y.startDate) },
          { label: 'Ends', text: (y) => y.endDate ?? '', render: (y) => formatBcDate(y.endDate) },
          AcademicActionsColumn<AcademicYear>({
            canManage,
            busy: actions.deleting,
            onView: actions.setViewing,
            onEdit: actions.setEditing,
            onDelete: actions.remove,
          }),
        ]}
      />
      {adding && (
        <AddAcademicYearModal onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload() }} />
      )}
      {actions.editing && (
        <AddAcademicYearModal
          academicYear={actions.editing}
          onClose={() => actions.setEditing(null)}
          onSaved={() => { actions.setEditing(null); reload() }}
        />
      )}
      {actions.viewing && (
        <RecordDetailsModal
          title="Academic year details"
          onClose={() => actions.setViewing(null)}
          details={[
            { label: 'Code', value: actions.viewing.code },
            { label: 'Description', value: actions.viewing.description ?? '' },
            { label: 'Starts', value: formatBcDate(actions.viewing.startDate) },
            { label: 'Ends', value: formatBcDate(actions.viewing.endDate) },
          ]}
        />
      )}
    </TablePage>
  )
}

/**
 * Adds or edits an academic year through AL API page 50184.
 *
 * Dates are `Edm.Date` in the page, so they travel as ISO days. An end date before
 * the start is refused by the API's schema and by AL, so it is also refused here
 * before the round trip.
 */
function AddAcademicYearModal({
  onClose,
  onSaved,
  academicYear,
}: {
  onClose: () => void
  onSaved: () => void
  academicYear?: AcademicYear
}) {
  const [code, setCode] = useState(academicYear?.code ?? '')
  const [description, setDescription] = useState(academicYear?.description ?? '')
  const [startDate, setStartDate] = useState(academicYear?.startDate ?? '')
  const [endDate, setEndDate] = useState(academicYear?.endDate ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    if (!code.trim()) return setError('An academic year code is required.')
    if (startDate && endDate && endDate < startDate) return setError('The end date cannot be before the start date.')
    setSaving(true)
    setError(null)
    try {
      if (academicYear) {
        await api.academicYears.update(academicYear.code, {
          description: description.trim(),
          startDate: startDate || null,
          endDate: endDate || null,
        })
      } else {
        await api.academicYears.create({
          code: code.trim(),
          description: description.trim() === '' ? undefined : description.trim(),
          startDate: startDate === '' ? undefined : startDate,
          endDate: endDate === '' ? undefined : endDate,
        })
      }
      onSaved()
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormModal title={academicYear ? 'Edit academic year' : 'Add academic year'} submitLabel={academicYear ? 'Save changes' : 'Create academic year'} onClose={onClose} onSubmit={save} saving={saving} error={error}>
      <label className="field"><span className="field-label">Code *</span><input value={code} onChange={(e) => setCode(e.target.value)} maxLength={10} placeholder="e.g. 2026/27" disabled={Boolean(academicYear)} /></label>
      <label className="field"><span className="field-label">Description</span><input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={100} /></label>
      <div className="form-grid two">
        <label>Starts<input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label>
        <label>Ends<input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></label>
      </div>
    </FormModal>
  )
}

export function SemestersPage({ role }: PageProps) {
  const { status, data, error, reload } = useApi(() => api.semesters.list({ top: 100 }), [])
  const rows = data?.items ?? []
  const [adding, setAdding] = useState(false)
  const canManage = role === 'System Administrator' || role === 'Registrar'
  const actions = useAcademicActions<Semester>('semester', (code) => api.semesters.delete(code), reload)

  return (
    <TablePage
      eyebrow="Academic setup"
      title="Semesters"
      subtitle="Teaching terms as stored in Business Central."
      action={canManage ? <button className="button primary" onClick={() => setAdding(true)}><Plus /> Add semester</button> : undefined}
    >
      {actions.actionError && <div className="form-error-banner" role="alert">{actions.actionError}</div>}
      <RecordTable
        rows={rows}
        loading={status === 'loading'}
        error={status === 'error' ? apiErrorMessage(error) : null}
        onRetry={reload}
        keyOf={(s) => s.code}
        searchPlaceholder="Search by semester code or year…"
        searchOf={(s) => `${s.code} ${s.description ?? ''} ${s.academicYearCode ?? ''}`}
        exportName="semesters"
        emptyLabel="No semesters are defined in Business Central yet."
        columns={[
          { label: 'Semester', text: (s) => s.code, render: (s) => <strong>{s.code}</strong> },
          { label: 'Description', text: (s) => s.description ?? '', render: (s) => s.description ?? '—' },
          { label: 'Academic year', text: (s) => s.academicYearCode ?? '', render: (s) => s.academicYearCode ?? '—' },
          { label: 'Starts', text: (s) => s.startDate ?? '', render: (s) => formatBcDate(s.startDate) },
          { label: 'Ends', text: (s) => s.endDate ?? '', render: (s) => formatBcDate(s.endDate) },
          AcademicActionsColumn<Semester>({
            canManage,
            busy: actions.deleting,
            onView: actions.setViewing,
            onEdit: actions.setEditing,
            onDelete: actions.remove,
          }),
        ]}
      />
      {adding && (
        <AddSemesterModal onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload() }} />
      )}
      {actions.editing && (
        <AddSemesterModal
          semester={actions.editing}
          onClose={() => actions.setEditing(null)}
          onSaved={() => { actions.setEditing(null); reload() }}
        />
      )}
      {actions.viewing && (
        <RecordDetailsModal
          title="Semester details"
          onClose={() => actions.setViewing(null)}
          details={[
            { label: 'Code', value: actions.viewing.code },
            { label: 'Description', value: actions.viewing.description ?? '' },
            { label: 'Academic year', value: actions.viewing.academicYearCode ?? '' },
            { label: 'Starts', value: formatBcDate(actions.viewing.startDate) },
            { label: 'Ends', value: formatBcDate(actions.viewing.endDate) },
          ]}
        />
      )}
    </TablePage>
  )
}

/**
 * Adds or edits a semester through AL API page 50185.
 *
 * A semester must exist before `CreateSemesterRegistration` will accept a code, so
 * this form is the step that unblocks student registration for a term. The
 * academic year is suggested from the years Business Central actually holds; AL
 * rejects a semester that points at one that does not exist.
 */
function AddSemesterModal({
  onClose,
  onSaved,
  semester,
}: {
  onClose: () => void
  onSaved: () => void
  semester?: Semester
}) {
  const academicYears = useApi(() => api.academicYears.list({ top: 100 }), [])
  const [code, setCode] = useState(semester?.code ?? '')
  const [description, setDescription] = useState(semester?.description ?? '')
  const [academicYearCode, setAcademicYearCode] = useState(semester?.academicYearCode ?? '')
  const [startDate, setStartDate] = useState(semester?.startDate ?? '')
  const [endDate, setEndDate] = useState(semester?.endDate ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const yearCodes = academicYears.data?.items.map((y) => y.code) ?? []

  const save = async () => {
    if (!code.trim()) return setError('A semester code is required.')
    if (startDate && endDate && endDate < startDate) return setError('The end date cannot be before the start date.')
    setSaving(true)
    setError(null)
    try {
      if (semester) {
        await api.semesters.update(semester.code, {
          description: description.trim(),
          academicYearCode: academicYearCode.trim() || null,
          startDate: startDate || null,
          endDate: endDate || null,
        })
      } else {
        await api.semesters.create({
          code: code.trim(),
          description: description.trim() === '' ? undefined : description.trim(),
          academicYearCode: academicYearCode.trim() === '' ? undefined : academicYearCode.trim(),
          startDate: startDate === '' ? undefined : startDate,
          endDate: endDate === '' ? undefined : endDate,
        })
      }
      onSaved()
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormModal title={semester ? 'Edit semester' : 'Add semester'} submitLabel={semester ? 'Save changes' : 'Create semester'} onClose={onClose} onSubmit={save} saving={saving} error={error}>
      <label className="field"><span className="field-label">Code *</span><input value={code} onChange={(e) => setCode(e.target.value)} maxLength={10} placeholder="e.g. 2026S1" disabled={Boolean(semester)} /></label>
      <label className="field"><span className="field-label">Description</span><input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={100} placeholder="e.g. September 2026 semester" /></label>
      <label className="field">
        <span className="field-label">Academic year</span>
        <input list="semester-year-codes" value={academicYearCode} onChange={(e) => setAcademicYearCode(e.target.value)} maxLength={10} placeholder="e.g. 2026" />
        <datalist id="semester-year-codes">
          {yearCodes.map((year) => <option key={year} value={year} />)}
        </datalist>
      </label>
      <div className="form-grid two">
        <label>Starts<input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label>
        <label>Ends<input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></label>
      </div>
      {academicYears.status === 'ready' && yearCodes.length === 0 && (
        <p className="muted">No academic years exist yet — create one first, or AL will reject this semester for pointing at a year that does not exist.</p>
      )}
    </FormModal>
  )
}

/* ------------------------------------------------------------------ */
/* Semester registration                                                */
/* ------------------------------------------------------------------ */

export function SemesterRegistrationsPage({ role, setPage }: PageProps) {
  // Registrations are readable only per student (`GET /registrations?studentNo=`):
  // there is no college-wide list endpoint, so the register is loaded by admission
  // number rather than shown as a partial guess. The button calls AL
  // `CreateSemesterRegistration` and shows the number Business Central assigned.
  const [studentNo, setStudentNo] = useState('')
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const { status, data, error, reload } = useApi(
    () =>
      loadedFor
        ? api.registrations.listForStudent(loadedFor)
        : Promise.resolve({ registrations: [] as SemesterRegistration[], truncated: false }),
    [loadedFor],
  )
  const rows = data?.registrations ?? []
  const [registering, setRegistering] = useState(false)
  const [created, setCreated] = useState<{ registrationNo: string; registration?: SemesterRegistration } | null>(null)

  return (
    <TablePage
      eyebrow="Registration"
      title="Semester registration"
      subtitle="Semester registrations stored in Business Central."
      action={(role !== 'Vice-Chancellor' && role !== 'Head of Department' && role !== 'Dean') ? <button className="button primary" onClick={() => setRegistering(true)}><Plus /> Register student</button> : undefined}
    >
      {created && (
        <div className="success-banner inline-banner">
          <Check />
          Registration <strong>{created.registrationNo}</strong> created for {created.registration?.studentNo ?? 'the student'} ·{' '}
          {created.registration?.semesterCode ?? 'semester'} · status {created.registration?.status ?? 'Open'}.{' '}
          <button className="link-button" onClick={() => setPage('Unit Registration')}>Add units</button>
        </div>
      )}
      <div className="toolbar">
        <div className="search">
          <Search />
          <input
            placeholder="Admission number, e.g. STU-0001"
            value={studentNo}
            onChange={(e) => setStudentNo(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') setLoadedFor(studentNo.trim() || null) }}
          />
        </div>
        <button className="button outline" disabled={!studentNo.trim()} onClick={() => setLoadedFor(studentNo.trim())}>
          Load registrations
        </button>
        {loadedFor && <button className="button outline" onClick={reload}>Refresh</button>}
      </div>

      <RecordTable
        rows={rows}
        loading={status === 'loading'}
        error={status === 'error' ? apiErrorMessage(error) : null}
        onRetry={reload}
        emptyLabel={
          loadedFor
            ? `No semester registrations exist in Business Central for ${loadedFor}.`
            : 'Enter an admission number to load that student\u2019s registrations — Business Central exposes them per student.'
        }
        keyOf={(r) => r.registrationNo}
        searchPlaceholder="Search by registration no., semester or status…"
        searchOf={(r) => `${r.registrationNo} ${r.semesterCode ?? ''} ${r.status ?? ''} ${r.registeredBy ?? ''}`}
        exportName="semester-registrations"
        filters={[
          {
            ariaLabel: 'Filter by status',
            options: statusOptions(['Open', 'Registered', 'Cancelled'], 'All statuses'),
            predicate: (r, v) => v.startsWith('All') || r.status === v,
          },
        ]}
        footerNote={data?.truncated ? 'This result was truncated by the API\u2019s Business Central page cap and may be incomplete.' : undefined}
        columns={[
          { label: 'Registration', text: (r) => r.registrationNo, render: (r) => <strong>{r.registrationNo}</strong> },
          { label: 'Student', text: (r) => r.studentNo ?? '', render: (r) => r.studentNo ?? '—' },
          { label: 'Program', text: (r) => r.programmeCode ?? '', render: (r) => r.programmeCode ?? '—' },
          { label: 'Semester', text: (r) => r.semesterCode ?? '', render: (r) => r.semesterCode ?? '—' },
          { label: 'Registered', text: (r) => r.registrationDate ?? '', render: (r) => formatBcDate(r.registrationDate) },
          {
            label: 'Status',
            text: (r) => r.status ?? '',
            render: (r) => (
              <Badge tone={r.status === 'Registered' ? 'green' : r.status === 'Cancelled' ? 'red' : 'amber'}>
                {r.status ?? '—'}
              </Badge>
            ),
          },
        ]}
      />
      {registering && (
        <RegisterStudentModal
          onClose={() => setRegistering(false)}
          onCreated={(result) => { setRegistering(false); setCreated(result) }}
        />
      )}
    </TablePage>
  )
}

/**
 * Register a student for a semester — AL `CreateSemesterRegistration`.
 *
 * The registration number comes from AL. The record starts Open: units are added
 * next and `CommitRegistration` re-checks the payment threshold, so this form
 * deliberately offers no "commit" shortcut.
 */
function RegisterStudentModal({ onClose, onCreated }: {
  onClose: () => void
  onCreated: (result: { registrationNo: string; registration?: SemesterRegistration }) => void
}) {
  const semesters = useApi(() => api.semesters.list({ top: 100 }), [])
  const [studentNo, setStudentNo] = useState('')
  const [semesterCode, setSemesterCode] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const semesterCodes = semesters.data?.items.map((s) => s.code) ?? []

  const save = async () => {
    if (!studentNo.trim()) return setError('An admission (student) number is required.')
    if (!semesterCode.trim()) return setError('A semester code is required.')
    setSaving(true)
    setError(null)
    try {
      onCreated(await api.registrations.create({ studentNo: studentNo.trim(), semesterCode: semesterCode.trim() }))
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormModal title="Register student for a semester" submitLabel="Create registration" onClose={onClose} onSubmit={save} saving={saving} error={error}>
      <label className="field"><span className="field-label">Admission (student) number *</span><input value={studentNo} onChange={(e) => setStudentNo(e.target.value)} maxLength={20} placeholder="e.g. STU-0001" /></label>
      <label className="field">
        <span className="field-label">Semester code *</span>
        <input list="semester-codes" value={semesterCode} onChange={(e) => setSemesterCode(e.target.value)} maxLength={10} placeholder="e.g. 2026S1" />
        <datalist id="semester-codes">
          {semesterCodes.map((code) => <option key={code} value={code} />)}
        </datalist>
      </label>
      {semesters.status === 'ready' && semesterCodes.length === 0 && (
        <p className="muted">No semesters exist in Business Central yet — AL will reject the registration until one is created.</p>
      )}
    </FormModal>
  )
}

/* ------------------------------------------------------------------ */
/* Unit registration                                                    */
/* ------------------------------------------------------------------ */

export function UnitRegistrationsPage({ role, setPage }: PageProps) {
  // Unit lines are listed per registration number (AL page 50190 has no
  // college-wide register either), so the screen loads one registration at a time.
  // The button calls AL `RegisterUnit`, which refuses a header that is not Open.
  const [registrationNo, setRegistrationNo] = useState('')
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const { status, data, error, reload } = useApi(
    () =>
      loadedFor
        ? api.registrations.listUnits(loadedFor)
        : Promise.resolve({ units: [] as UnitRegistrationLine[], truncated: false }),
    [loadedFor],
  )
  const rows = data?.units ?? []
  const [registering, setRegistering] = useState(false)
  const [added, setAdded] = useState<{ registrationNo: string; units?: UnitRegistrationLine[] } | null>(null)

  return (
    <TablePage
      eyebrow="Registration"
      title="Unit registration"
      subtitle="Unit registrations stored in Business Central."
      action={
        (role !== 'Head of Department' && role !== 'Dean')
          ? <button className="button primary" onClick={() => setRegistering(true)}><Plus /> Register unit</button>
          : undefined
      }
    >
      {added && (
        <div className="success-banner inline-banner">
          <Check />
          Unit registered on <strong>{added.registrationNo}</strong>
          {added.units && added.units.length > 0
            ? ` — the registration now holds ${added.units.length} unit${added.units.length === 1 ? '' : 's'} (${added.units.map((u) => u.unitCode).join(', ')}).`
            : '.'}
        </div>
      )}
      <div className="toolbar">
        <div className="search">
          <Search />
          <input
            placeholder="Registration number, e.g. REG-0001"
            value={registrationNo}
            onChange={(e) => setRegistrationNo(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') setLoadedFor(registrationNo.trim() || null) }}
          />
        </div>
        <button className="button outline" disabled={!registrationNo.trim()} onClick={() => setLoadedFor(registrationNo.trim())}>
          Load units
        </button>
        {loadedFor && <button className="button outline" onClick={reload}>Refresh</button>}
      </div>

      <RecordTable
        rows={rows}
        loading={status === 'loading'}
        error={status === 'error' ? apiErrorMessage(error) : null}
        onRetry={reload}
        emptyLabel={
          loadedFor
            ? `No units are registered on ${loadedFor} in Business Central.`
            : 'Enter a registration number to load its unit lines — Business Central exposes them per registration.'
        }
        keyOf={(r) => `${r.registrationNo}-${r.lineNo}`}
        searchPlaceholder="Search by unit code, stage or status…"
        searchOf={(r) => `${r.unitCode} ${r.stage} ${r.status ?? ''}`}
        exportName="unit-registrations"
        filters={[
          {
            ariaLabel: 'Filter by mandate',
            options: statusOptions(['Mandatory', 'Elective'], 'All units'),
            predicate: (r, v) => v.startsWith('All') || (v === 'Mandatory' ? r.mandatory : !r.mandatory),
          },
        ]}
        footerNote={data?.truncated ? 'This result was truncated by the API\u2019s Business Central page cap and may be incomplete.' : undefined}
        columns={[
          { label: 'Line', text: (r) => String(r.lineNo), render: (r) => <span className="row-number">{r.lineNo}</span> },
          { label: 'Unit', text: (r) => r.unitCode, render: (r) => <strong>{r.unitCode}</strong> },
          { label: 'Stage', text: (r) => String(r.stage), render: (r) => r.stage },
          {
            label: 'Type',
            text: (r) => (r.mandatory ? 'Mandatory' : 'Elective'),
            render: (r) => <Badge tone={r.mandatory ? 'blue' : 'neutral'}>{r.mandatory ? 'Mandatory' : 'Elective'}</Badge>,
          },
          {
            label: 'Status',
            text: (r) => r.status ?? '',
            render: (r) => <Badge tone={r.status === 'Registered' ? 'green' : 'amber'}>{r.status ?? '—'}</Badge>,
          },
        ]}
      />
      {registering && (
        <RegisterUnitModal
          onClose={() => setRegistering(false)}
          onRegistered={(result) => {
            setRegistering(false)
            setAdded(result)
            setRegistrationNo(result.registrationNo)
            setLoadedFor(result.registrationNo)
          }}
        />
      )}
    </TablePage>
  )
}

/**
 * Register one unit on an open semester registration — AL `RegisterUnit`.
 *
 * The stage is asked for explicitly because AL validates it against the
 * programme's stage count; guessing it here would produce a rejection the user
 * cannot explain. The response carries every line on the registration, so the
 * screen shows what AL actually holds rather than only what was submitted.
 */
function RegisterUnitModal({ onClose, onRegistered }: {
  onClose: () => void
  onRegistered: (result: { registrationNo: string; units?: UnitRegistrationLine[] }) => void
}) {
  const unitsPage = useApi(() => api.units.list({ top: 100 }), [])
  const [registrationNo, setRegistrationNo] = useState('')
  const [unitCode, setUnitCode] = useState('')
  const [stage, setStage] = useState('1')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const unitCodes = unitsPage.data?.items.map((u) => u.code) ?? []

  const save = async () => {
    if (!registrationNo.trim()) return setError('A registration number is required.')
    if (!unitCode.trim()) return setError('A unit code is required.')
    const stageNumber = Number(stage)
    if (!Number.isInteger(stageNumber) || stageNumber < 1) return setError('Stage must be a whole number of 1 or more.')

    setSaving(true)
    setError(null)
    try {
      onRegistered(
        await api.registrations.registerUnit({
          registrationNo: registrationNo.trim(),
          unitCode: unitCode.trim(),
          stage: stageNumber,
        }),
      )
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormModal title="Register a unit" submitLabel="Register unit" onClose={onClose} onSubmit={save} saving={saving} error={error}>
      <label className="field"><span className="field-label">Registration number *</span><input value={registrationNo} onChange={(e) => setRegistrationNo(e.target.value)} maxLength={20} placeholder="From semester registration" /></label>
      <label className="field">
        <span className="field-label">Unit code *</span>
        <input list="unit-codes" value={unitCode} onChange={(e) => setUnitCode(e.target.value)} maxLength={10} />
        <datalist id="unit-codes">
          {unitCodes.map((code) => <option key={code} value={code} />)}
        </datalist>
      </label>
      <label className="field"><span className="field-label">Stage *</span><input type="number" min={1} max={20} value={stage} onChange={(e) => setStage(e.target.value)} /></label>
      {unitsPage.status === 'ready' && unitCodes.length === 0 && (
        <p className="muted">No units exist in Business Central yet — create one under Program units first, or type the code AL expects.</p>
      )}
    </FormModal>
  )
}

/* ------------------------------------------------------------------ */
/* Finance: charges, payments, balances                                  */
/* ------------------------------------------------------------------ */

export function ChargesPage({ role }: PageProps) {
  // Charges come from Business Central (AL page 50191) once the API is
  // configured. Until then the list is empty: this page never invents a charge.
  const records: typeof studentCharges = []
  const isFinanceUser = role === 'Finance Officer' || role === 'System Administrator'
  const rows = useMemo(() => scopeRows(records, role), [records, role])

  return (
    <TablePage
      eyebrow="Finance"
      title="Student charges"
      subtitle={isFinanceUser ? 'Fee charges posted to student accounts.' : 'Fee charges on your account. Payments are handled by the Finance Office.'}
    >
      <RecordTable
        rows={rows}
        emptyLabel="No student charges are stored in Business Central yet."
        keyOf={(c) => `${c.ref}-${c.admission}`}
        searchPlaceholder="Search by student, charge type or ref…"
        searchOf={(c) => `${c.name} ${c.admission} ${c.charge} ${c.ref}`}
        exportName="student-charges"
        filters={[
          { ariaLabel: 'Filter by charge type', options: statusOptions(['Semester fee', 'Registration fee', 'Examination fee', 'Library fee', 'Hostel fee', 'Student union fee', 'Caution money', 'ID card fee'], 'All charges'), predicate: (c, v) => v.startsWith('All') || c.charge === v },
          { ariaLabel: 'Filter by status', options: statusOptions(['Posted', 'Pending'], 'All statuses'), predicate: (c, v) => v.startsWith('All') || c.status === v },
        ]}
        columns={[
          { label: 'Ref', text: (c) => c.ref, render: (c) => <strong>{c.ref}</strong> },
          {
            label: 'Student', text: (c) => c.name, render: (c) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(c.name)}</div>
                <div><strong>{c.name}</strong><span>{c.admission}</span></div>
              </div>
            ),
          },
          { label: 'Program', text: (c) => c.program, render: (c) => c.program },
          { label: 'Charge', text: (c) => c.charge, render: (c) => <strong>{c.charge}</strong> },
          { label: 'Semester', text: (c) => c.semester, render: (c) => <span>{c.semester}<span className="cell-sub">{c.date}</span></span> },
          { label: 'Amount', text: (c) => `KES ${money(c.amount)}`, render: (c) => <strong>KES {money(c.amount)}</strong> },
          { label: 'Status', text: (c) => c.status, render: (c) => <Badge tone={c.status === 'Posted' ? 'green' : 'amber'}>{c.status}</Badge> },
        ]}
      />
    </TablePage>
  )
}

export function PaymentsPage({ role }: PageProps) {
  const { status, data, error, reload } = useApi(() => api.cashReceiptJournals.list({ top: 100 }), [])
  const rows = data?.items ?? []

  return (
    <TablePage
      eyebrow="Finance"
      title="Fee payments"
      subtitle="Application fee receipts staged in the Business Central Cash Receipt Journal."
    >
      <RecordTable
        rows={rows}
        loading={status === 'loading'}
        error={status === 'error' ? apiErrorMessage(error) : undefined}
        onRetry={reload}
        emptyLabel="No application-fee cash receipt journal lines exist in Business Central yet."
        keyOf={(p) => p.id}
        searchPlaceholder="Search by application, payment code or account…"
        searchOf={(p) => `${p.applicationNo ?? ''} ${p.paymentCode ?? ''} ${p.accountNo ?? ''} ${p.description ?? ''}`}
        exportName="fee-payments"
        filters={[]}
        columns={[
          { label: 'Posting date', text: (p) => p.postingDate ?? '—', render: (p) => p.postingDate ?? '—' },
          { label: 'Payment code', text: (p) => p.paymentCode ?? '—', render: (p) => <strong>{p.paymentCode ?? '—'}</strong> },
          { label: 'Application', text: (p) => p.applicationNo ?? '—', render: (p) => p.applicationNo ?? '—' },
          { label: 'Account', text: (p) => p.accountNo ?? '—', render: (p) => <span>{p.accountNo ?? '—'}<span className="cell-sub">{p.accountType ?? ''}</span></span> },
          { label: 'Description', text: (p) => p.description ?? '—', render: (p) => p.description ?? '—' },
          { label: 'Amount', text: (p) => `KES ${money(p.amount)}`, render: (p) => <strong>KES {money(p.amount)}</strong> },
          { label: 'Bal. account', text: (p) => p.balAccountNo ?? '—', render: (p) => <span>{p.balAccountNo ?? '—'}<span className="cell-sub">{p.balAccountType ?? ''}</span></span> },
        ]}
      />
    </TablePage>
  )
}

export function BalancesPage({ role, setPage }: PageProps) {
  const isFinanceUser = role === 'Finance Officer' || role === 'System Administrator'
  return (
    <TablePage
      eyebrow="Finance"
      title="Fee balances"
      subtitle={`Threshold: at least ${FEE_THRESHOLD_PERCENT}% of the semester fee must be paid for full registration eligibility.${isFinanceUser ? '' : ' Financial transactions are restricted to the Finance Office.'}`}
    >
      <RecordTable<FeeBalance>
        rows={scopeRows<FeeBalance>([], role)}
        emptyLabel="No fee balances are stored in Business Central yet."
        keyOf={(b) => b.admission}
        searchPlaceholder="Search by student, admission no. or program…"
        searchOf={(b) => `${b.name} ${b.admission} ${b.program}`}
        exportName="fee-balances"
        filters={[
          { ariaLabel: 'Filter by program', options: statusOptions(programOptions, 'All programs'), predicate: (b, v) => v.startsWith('All') || b.program === v },
          {
            ariaLabel: 'Filter by threshold', options: statusOptions(['Met', 'Below threshold'], 'All students'), predicate: (b, v) => v.startsWith('All') || (v === 'Met' ? b.thresholdMet : !b.thresholdMet),
          },
        ]}
        columns={[
          {
            label: 'Student', text: (b) => b.name, render: (b) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(b.name)}</div>
                <div><strong>{b.name}</strong><span>{b.admission}</span></div>
              </div>
            ),
          },
          { label: 'Program', text: (b) => b.program, render: (b) => b.program },
          { label: 'Semester', text: (b) => b.semester, render: (b) => b.semester },
          { label: 'Invoiced', text: (b) => `KES ${money(b.invoiced)}`, render: (b) => <strong>KES {money(b.invoiced)}</strong> },
          { label: 'Paid', text: (b) => `KES ${money(b.paid)}`, render: (b) => <span>KES {money(b.paid)}<span className="cell-sub">{b.percentPaid}%</span></span> },
          { label: 'Balance', text: (b) => `KES ${money(b.balance)}`, render: (b) => <strong>KES {money(b.balance)}</strong> },
          {
            label: 'Threshold', text: (b) => (b.thresholdMet ? 'Met' : 'Below threshold'), render: (b) =>
              b.thresholdMet
                ? <Badge tone="green">Met · {b.percentPaid}%</Badge>
                : <Badge tone="amber">Below · {b.percentPaid}%</Badge>,
          },
          {
            label: 'Actions', text: () => '', render: (b) => isFinanceUser ? (
              <button className="view-button" onClick={() => setPage('Fee Payments')}>Record payment</button>
            ) : <span className="cell-sub">Finance only</span>,
          },
        ]}
      />
    </TablePage>
  )
}

/* ------------------------------------------------------------------ */
/* Reports                                                              */
/* ------------------------------------------------------------------ */

export function ApplicationsRegisterPage(_props: PageProps) {
  // Applications come from AL API page 50187 — the same records the approval
  // workflow writes, so the register can never disagree with the decisions.
  const { status, data, error, reload } = useApi(() => api.applications.list({ top: 100 }), [])
  const rows = data?.items ?? []

  const approved = rows.filter((a) => a.status === 'Approved').length
  const rejected = rows.filter((a) => a.status === 'Rejected').length
  const awaiting = rows.filter((a) => a.status === 'Submitted' || a.status === 'HOD Approved').length
  const applicantName = (a: Application) => [a.firstName, a.middleName, a.lastName].filter(Boolean).join(' ')

  const statusTone = (value: string | null) =>
    value === 'Approved' ? 'green' : value === 'Rejected' ? 'red' : value === 'HOD Approved' ? 'blue' : 'amber'

  return (
    <TablePage eyebrow="Reports" title="Applications register" subtitle="Applications as stored in Business Central.">
      <div className="stat-grid stat-grid-4">
        <div className="stat-card blue"><div className="stat-top"><span>Total applications</span><FileText /></div><strong>{rows.length}</strong><div className="stat-note">in register</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Approved</span><Check /></div><strong>{approved}</strong><div className="stat-note">admitted</div></div>
        <div className="stat-card amber"><div className="stat-top"><span>Awaiting decision</span><ClipboardCheck /></div><strong>{awaiting}</strong><div className="stat-note">submitted or with the Dean</div></div>
        <div className="stat-card red"><div className="stat-top"><span>Rejected</span><XCircle /></div><strong>{rejected}</strong><div className="stat-note">closed</div></div>
      </div>
      <RecordTable
        rows={rows}
        loading={status === 'loading'}
        error={status === 'error' ? apiErrorMessage(error) : null}
        onRetry={reload}
        keyOf={(a) => a.applicationNo}
        searchPlaceholder="Search the register by name, application no. or program…"
        searchOf={(a) => `${a.applicationNo} ${applicantName(a)} ${a.programmeCode ?? ''}`}
        exportName="applications-register"
        emptyLabel="No applications are stored in Business Central yet."
        filters={[
          {
            ariaLabel: 'Filter by status',
            options: statusOptions(['Draft', 'Submitted', 'HOD Approved', 'Approved', 'Rejected'], 'All statuses'),
            predicate: (a, v) => v.startsWith('All') || a.status === v,
          },
          {
            ariaLabel: 'Filter by academic year',
            options: statusOptions(
              Array.from(new Set(rows.map((a) => a.academicYearCode).filter((y): y is string => Boolean(y)))),
              'All academic years',
            ),
            predicate: (a, v) => v.startsWith('All') || a.academicYearCode === v,
          },
        ]}
        columns={[
          { label: 'Application', text: (a) => a.applicationNo, render: (a) => <strong>{a.applicationNo}</strong> },
          {
            label: 'Applicant', text: applicantName, render: (a) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(applicantName(a) || '?')}</div>
                <div><strong>{applicantName(a) || '—'}</strong><span>{a.gender ?? ''}</span></div>
              </div>
            ),
          },
          { label: 'Program', text: (a) => a.programmeCode ?? '', render: (a) => a.programmeCode ?? '—' },
          { label: 'Academic year', text: (a) => a.academicYearCode ?? '', render: (a) => a.academicYearCode ?? '—' },
          { label: 'Fee', text: (a) => a.applicationFeeStatus ?? '', render: (a) => <Badge tone={a.applicationFeeStatus === 'Paid' ? 'green' : 'amber'}>{a.applicationFeeStatus ?? '—'}</Badge> },
          { label: 'Status', text: (a) => a.status ?? '', render: (a) => <Badge tone={statusTone(a.status)}>{a.status ?? '—'}</Badge> },
          { label: 'Applied', text: (a) => a.applicationDate ?? '', render: (a) => formatBcDate(a.applicationDate) },
        ]}
      />
    </TablePage>
  )
}

export function ApprovalStatusPage(_props: PageProps) {
  // The approval trail is Business Central's: status transitions and the HOD/Dean
  // who made them come straight from the application record.
  const { status, data, error, reload } = useApi(() => api.applications.list({ top: 100 }), [])
  const rows = data?.items ?? []
  const count = (value: string) => rows.filter((a) => a.status === value).length
  const applicantName = (a: Application) => [a.firstName, a.middleName, a.lastName].filter(Boolean).join(' ')

  return (
    <TablePage eyebrow="Reports" title="Approval status" subtitle="Where each application stands in the HOD → Dean workflow, as stored in Business Central.">
      <div className="stat-grid stat-grid-4">
        <div className="stat-card amber"><div className="stat-top"><span>At HOD stage</span><ClipboardCheck /></div><strong>{count('Submitted')}</strong><div className="stat-note">awaiting first review</div></div>
        <div className="stat-card purple"><div className="stat-top"><span>At Dean stage</span><FileSignature /></div><strong>{count('HOD Approved')}</strong><div className="stat-note">awaiting final approval</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Approved / Admitted</span><Check /></div><strong>{count('Approved')}</strong><div className="stat-note">workflow passed</div></div>
        <div className="stat-card red"><div className="stat-top"><span>Rejected</span><AlertCircle /></div><strong>{count('Rejected')}</strong><div className="stat-note">closed</div></div>
      </div>
      <RecordTable
        rows={rows}
        loading={status === 'loading'}
        error={status === 'error' ? apiErrorMessage(error) : null}
        onRetry={reload}
        keyOf={(a) => a.applicationNo}
        searchPlaceholder="Search by name, application no. or program…"
        searchOf={(a) => `${a.applicationNo} ${applicantName(a)} ${a.programmeCode ?? ''} ${a.status ?? ''}`}
        exportName="approval-status"
        emptyLabel="No applications are stored in Business Central yet."
        filters={[
          {
            ariaLabel: 'Filter by workflow status',
            options: statusOptions(['Draft', 'Submitted', 'HOD Approved', 'Approved', 'Rejected'], 'All statuses'),
            predicate: (a, v) => v.startsWith('All') || a.status === v,
          },
        ]}
        columns={[
          { label: 'Application', text: (a) => a.applicationNo, render: (a) => <strong>{a.applicationNo}</strong> },
          {
            label: 'Applicant', text: applicantName, render: (a) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(applicantName(a) || '?')}</div>
                <div><strong>{applicantName(a) || '—'}</strong><span>{a.programmeCode ?? ''}</span></div>
              </div>
            ),
          },
          { label: 'HOD decision', text: (a) => a.hodApprovedBy ?? '', render: (a) => a.hodApprovedBy ? <span>{a.hodApprovedBy}<span className="cell-sub">{formatBcDate(a.hodApprovalDate)}</span></span> : <span className="cell-sub">—</span> },
          { label: 'Dean decision', text: (a) => a.deanApprovedBy ?? '', render: (a) => a.deanApprovedBy ? <span>{a.deanApprovedBy}<span className="cell-sub">{formatBcDate(a.deanApprovalDate)}</span></span> : <span className="cell-sub">—</span> },
          {
            label: 'Status',
            text: (a) => a.status ?? '',
            render: (a) => <Badge tone={a.status === 'Approved' ? 'green' : a.status === 'Rejected' ? 'red' : a.status === 'HOD Approved' ? 'blue' : 'amber'}>{a.status ?? '—'}</Badge>,
          },
        ]}
      />
    </TablePage>
  )
}

export function AdmissionsReportPage(_props: PageProps) {
  const { status, data, error, reload } = useApi(() => api.applications.list({ top: 100 }), [])
  const rows = data?.items ?? []
  const applicantName = (a: Application) => [a.firstName, a.middleName, a.lastName].filter(Boolean).join(' ')

  return (
    <TablePage eyebrow="Reports" title="Admissions report" subtitle="Admissions summary from the applications stored in Business Central.">
      <div className="stat-grid stat-grid-4">
        <div className="stat-card blue"><div className="stat-top"><span>Applications</span><FileText /></div><strong>{rows.length}</strong><div className="stat-note">in register</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Approved</span><Check /></div><strong>{rows.filter((a) => a.status === 'Approved').length}</strong><div className="stat-note">final decisions</div></div>
        <div className="stat-card purple"><div className="stat-top"><span>Female</span><Users /></div><strong>{rows.filter((a) => a.gender === 'Female').length}</strong><div className="stat-note">gender distribution</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Male</span><Users /></div><strong>{rows.filter((a) => a.gender === 'Male').length}</strong><div className="stat-note">gender distribution</div></div>
      </div>
      <RecordTable
        rows={rows}
        loading={status === 'loading'}
        error={status === 'error' ? apiErrorMessage(error) : null}
        onRetry={reload}
        keyOf={(a) => a.applicationNo}
        searchPlaceholder="Search by name, application no. or program…"
        searchOf={(a) => `${a.applicationNo} ${applicantName(a)} ${a.programmeCode ?? ''} ${a.gender ?? ''} ${a.status ?? ''}`}
        exportName="admissions-report"
        emptyLabel="No applications are stored in Business Central yet."
        filters={[
          {
            ariaLabel: 'Filter by gender',
            options: statusOptions(['Female', 'Male', 'Other'], 'All genders'),
            predicate: (a, v) => v.startsWith('All') || a.gender === v,
          },
          {
            ariaLabel: 'Filter by status',
            options: statusOptions(['Draft', 'Submitted', 'HOD Approved', 'Approved', 'Rejected'], 'All statuses'),
            predicate: (a, v) => v.startsWith('All') || a.status === v,
          },
        ]}
        columns={[
          { label: 'Application', text: (a) => a.applicationNo, render: (a) => <strong>{a.applicationNo}</strong> },
          {
            label: 'Applicant', text: applicantName, render: (a) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(applicantName(a) || '?')}</div>
                <div><strong>{applicantName(a) || '—'}</strong><span>{a.gender ?? ''}</span></div>
              </div>
            ),
          },
          { label: 'Program', text: (a) => a.programmeCode ?? '', render: (a) => a.programmeCode ?? '—' },
          { label: 'Academic year', text: (a) => a.academicYearCode ?? '', render: (a) => a.academicYearCode ?? '—' },
          { label: 'Fee', text: (a) => a.applicationFeeStatus ?? '', render: (a) => <Badge tone={a.applicationFeeStatus === 'Paid' ? 'green' : 'amber'}>{a.applicationFeeStatus ?? '—'}</Badge> },
          { label: 'Status', text: (a) => a.status ?? '', render: (a) => <Badge tone={a.status === 'Approved' ? 'green' : a.status === 'Rejected' ? 'red' : 'amber'}>{a.status ?? '—'}</Badge> },
        ]}
      />
    </TablePage>
  )
}

export function RegistrationReportPage(_props: PageProps) {
  // No college-wide registration list endpoint exists, so the report is empty and
  // its figures are zero rather than fixtures.
  const scoped: typeof semesterRegistrations = []
  const approved = scoped.filter((r) => r.status === 'Approved').length
  const pending = scoped.filter((r) => r.status === 'Pending').length
  const belowThreshold = scoped.length - approved - pending
  return (
    <TablePage eyebrow="Reports" title="Registration report" subtitle="Semester registration health across the selected scope.">
      <div className="stat-grid stat-grid-4">
        <div className="stat-card green"><div className="stat-top"><span>Approved</span><GraduationCap /></div><strong>{approved}</strong><div className="stat-note">fully registered</div></div>
        <div className="stat-card amber"><div className="stat-top"><span>Pending</span><ClipboardCheck /></div><strong>{pending}</strong><div className="stat-note">awaiting review or fee threshold</div></div>
        <div className="stat-card red"><div className="stat-top"><span>Rejected / Deferred</span><AlertCircle /></div><strong>{belowThreshold}</strong><div className="stat-note">need follow-up</div></div>
      </div>
      <RecordTable
        rows={scoped}
        keyOf={(r) => r.ref}
        searchPlaceholder="Search by student, program or registration ref…"
        searchOf={(r) => `${r.ref} ${r.name} ${r.admission} ${r.program} ${r.status}`}
        exportName="registration-report"
        filters={[
          { ariaLabel: 'Filter by program', options: statusOptions(programOptions, 'All programs'), predicate: (r, v) => v.startsWith('All') || r.program === v },
          { ariaLabel: 'Filter by status', options: statusOptions(['Approved', 'Pending', 'Rejected', 'Deferred'], 'All statuses'), predicate: (r, v) => v.startsWith('All') || r.status === v },
        ]}
        columns={[
          { label: 'Ref', text: (r) => r.ref, render: (r) => <strong>{r.ref}</strong> },
          {
            label: 'Student', text: (r) => r.name, render: (r) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(r.name)}</div>
                <div><strong>{r.name}</strong><span>{r.admission}</span></div>
              </div>
            ),
          },
          { label: 'Program', text: (r) => r.program, render: (r) => r.program },
          { label: 'Semester', text: (r) => `Sem ${r.semester} · ${r.academicYear}`, render: (r) => `Sem ${r.semester} · ${r.academicYear}` },
          { label: 'Units', text: (r) => String(r.units), render: (r) => r.units },
          { label: 'Status', text: (r) => r.status, render: (r) => <Badge tone={r.status === 'Approved' ? 'green' : r.status === 'Pending' ? 'amber' : r.status === 'Deferred' ? 'blue' : 'red'}>{r.status}</Badge> },
        ]}
      />
    </TablePage>
  )
}

export function FeeReportsPage({ role }: PageProps) {
  // Zeros until Business Central returns real balances: a report must not show
  // invented money.
  const scopes: FeeBalance[] = useMemo(() => scopeRows<FeeBalance>([], role), [role])
  const collected = 0
  const outstanding = scopes.reduce((sum, b) => sum + b.balance, 0)
  const below = scopes.filter((b) => !b.thresholdMet).length
  return (
    <TablePage eyebrow="Reports" title="Fee reports" subtitle={`Fee collection summary · students must pay at least ${FEE_THRESHOLD_PERCENT}% for registration eligibility.`}>
      <div className="stat-grid stat-grid-4">
        <div className="stat-card green"><div className="stat-top"><span>Recorded payments</span><FileText /></div><strong>KES {money(collected)}</strong><div className="stat-note">students scoped</div></div>
        <div className="stat-card amber"><div className="stat-top"><span>Outstanding balances</span><AlertCircle /></div><strong>KES {money(outstanding)}</strong><div className="stat-note">students scoped</div></div>
        <div className="stat-card red"><div className="stat-top"><span>Below threshold</span><AlertCircle /></div><strong>{below}</strong><div className="stat-note">under {FEE_THRESHOLD_PERCENT}% paid</div></div>
      </div>
      <RecordTable
        rows={scopes}
        keyOf={(b) => b.admission}
        searchPlaceholder="Search by student, admission no. or program…"
        searchOf={(b) => `${b.name} ${b.admission} ${b.program} ${b.thresholdMet ? 'met' : 'below'}`}
        exportName="fee-report"
        filters={[
          { ariaLabel: 'Filter by program', options: statusOptions(programOptions, 'All programs'), predicate: (b, v) => v.startsWith('All') || b.program === v },
          {
            ariaLabel: 'Filter by threshold', options: statusOptions(['Met', 'Below threshold'], 'All students'), predicate: (b, v) => v.startsWith('All') || (v === 'Met' ? b.thresholdMet : !b.thresholdMet),
          },
        ]}
        columns={[
          {
            label: 'Student', text: (b) => b.name, render: (b) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(b.name)}</div>
                <div><strong>{b.name}</strong><span>{b.admission}</span></div>
              </div>
            ),
          },
          { label: 'Program', text: (b) => b.program, render: (b) => b.program },
          { label: 'Invoiced', text: (b) => `KES ${money(b.invoiced)}`, render: (b) => <strong>KES {money(b.invoiced)}</strong> },
          { label: 'Paid', text: (b) => `KES ${money(b.paid)}`, render: (b) => <span>KES {money(b.paid)}<span className="cell-sub">{b.percentPaid}%</span></span> },
          { label: 'Balance', text: (b) => `KES ${money(b.balance)}`, render: (b) => <strong>KES {money(b.balance)}</strong> },
          { label: 'Threshold', text: (b) => (b.thresholdMet ? 'Met' : 'Below threshold'), render: (b) => b.thresholdMet ? <Badge tone="green">Met · {b.percentPaid}%</Badge> : <Badge tone="amber">Below · {b.percentPaid}%</Badge> },
        ]}
      />
    </TablePage>
  )
}

/* ------------------------------------------------------------------ */
/* Admission letters                                                    */
/* ------------------------------------------------------------------ */

export function AdmissionLettersPage({ role, setPage }: PageProps) {
  const { status, data, error, reload } = useApi(() => api.applications.list({ top: 100 }), [])
  const rows = (data?.items ?? []).filter((application) => application.admissionLetterIssued)
  const [signing, setSigning] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const signLetter = async (application: Application) => {
    setSigning(application.applicationNo)
    setMessage(null)
    try {
      await api.applications.signAdmissionLetter(application.applicationNo)
      setMessage(`Admission letter signed for ${applicantName(application)}.`)
      reload()
    } catch (err) {
      setMessage(apiErrorMessage(err))
    } finally {
      setSigning(null)
    }
  }

  return (
    <TablePage
      eyebrow="Admissions"
      title="Admission letters"
      subtitle={status === 'ready' ? `${rows.length} issued letters from Business Central.` : 'Issued letters are read from Business Central.'}
      action={role === 'Vice-Chancellor' ? <button className="button outline" onClick={() => setPage('VC Signatures')}><FileSignature /> VC signature queue</button> : undefined}
    >
      {message && <div className="success-banner inline-banner" role="status"><Check /> {message}</div>}
      <RecordTable
        rows={rows}
        keyOf={(l) => l.applicationNo}
        searchPlaceholder="Search by applicant, letter ref or program…"
        searchOf={(l) => `${l.applicationNo} ${applicantName(l)} ${l.programmeCode ?? ''} ${l.academicYearCode ?? ''}`}
        exportName="admission-letters"
        loading={status === 'loading'}
        error={status === 'error' ? apiErrorMessage(error) : undefined}
        onRetry={reload}
        emptyLabel="No admission letters have been issued yet."
        filters={[
          { ariaLabel: 'Filter by status', options: statusOptions(['Pending VC Signature', 'Signed'], 'All statuses'), predicate: (l, v) => v.startsWith('All') || (v === 'Signed' ? l.admissionLetterSigned : !l.admissionLetterSigned) },
          { ariaLabel: 'Filter by academic year', options: statusOptions(Array.from(new Set(rows.map((l) => l.academicYearCode).filter((year): year is string => Boolean(year)))), 'All academic years'), predicate: (l, v) => v.startsWith('All') || l.academicYearCode === v },
        ]}
        columns={[
          { label: 'Letter', text: (l) => l.applicationNo, render: (l) => <strong>Letter · {l.applicationNo}</strong> },
          {
            label: 'Applicant', text: applicantName, render: (l) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(applicantName(l))}</div>
                <div><strong>{applicantName(l)}</strong><span>{l.email ?? '—'}</span></div>
              </div>
            ),
          },
          { label: 'Program', text: (l) => l.programmeCode ?? '', render: (l) => l.programmeCode ?? '—' },
          { label: 'Issued', text: (l) => l.admissionLetterIssuedDate ?? '', render: (l) => l.admissionLetterIssuedDate ?? '—' },
          { label: 'Status', text: (l) => l.admissionLetterSigned ? 'Signed' : 'Pending VC Signature', render: (l) => <Badge tone={l.admissionLetterSigned ? 'green' : 'amber'}>{l.admissionLetterSigned ? 'Signed' : 'Pending VC Signature'}</Badge> },
          { label: 'Action', text: () => 'View or sign', render: (l) => role === 'Vice-Chancellor' && !l.admissionLetterSigned ? <button className="view-button" disabled={signing === l.applicationNo} onClick={() => void signLetter(l)}>{signing === l.applicationNo ? 'Signing…' : 'Sign letter'}</button> : <span className="cell-sub">{l.admissionLetterSigned ? `Signed by ${l.admissionLetterSignedBy ?? 'VC'}` : 'Awaiting VC action'}</span> },
        ]}
      />
    </TablePage>
  )
}

/* ------------------------------------------------------------------ */
/* System settings                                                      */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Fallback for pages without a dedicated dataset yet                    */
/* ------------------------------------------------------------------ */

export function PlaceholderPage({ page, setPage }: { page: string; setPage: (v: string) => void }) {
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Workspace</p>
          <h2>{page}</h2>
          <p className="muted">This workspace is ready for integration with the university API.</p>
        </div>
      </div>
      <section className="panel full-panel">
        <div className="empty-state">
          <div className="empty-icon"><FileText /></div>
          <h3>{page}</h3>
          <p>Records for {page.toLowerCase()} will appear here once connected to the university API.</p>
          <button className="button outline" onClick={() => setPage('Dashboard')}>Back to dashboard</button>
        </div>
      </section>
    </>
  )
}

const SETTINGS_TAGS = ['Enable two-factor authentication', 'Lock academic records after registration closes', 'Publish admission letters on approval'] as const

/**
 * System settings.
 *
 * The only configuration this screen carries is a set of module preferences that are
 * session-only UI toggles, labelled as such rather than presented as saved server
 * settings. There is no mail configuration here: the API sends no email, and its SMTP
 * settings were removed along with the OTP flows.
 */
export function SystemSettingsPage() {
  const [values, setValues] = useState(
    () => Object.fromEntries(SETTINGS_TAGS.map((tag) => [tag, true])) as Record<string, boolean>,
  )
  const toggle = (tag: string) => setValues((prev) => ({ ...prev, [tag]: !prev[tag] }))

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administration</p>
          <h2>System settings</h2>
          <p className="muted">Module preferences for this workspace.</p>
        </div>
      </div>

      <section className="panel">
        <div className="panel-heading"><div><h3>Module preferences</h3><p className="muted">These toggles are UI-only in this session; they are not saved to the API.</p></div></div>
        <div className="settings-list">
          {SETTINGS_TAGS.map((tag) => (
            <label key={tag} className="settings-row">
              <div>
                <strong>{tag}</strong>
                <p className="muted">Applies across every role in this session.</p>
              </div>
              <input type="checkbox" checked={values[tag]} onChange={() => toggle(tag)} />
            </label>
          ))}
        </div>
      </section>
    </>
  )
}
