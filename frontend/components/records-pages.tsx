/**
 * Role-scoped data-table pages for every dataset in the system.
 * All tables share RecordTable: search + filters + pagination + CSV export.
 * Data visibility is filtered with scopeForRole (frontend demo scoping only).
 */
'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Check,
  ClipboardCheck,
  Download,
  FileSignature,
  FileText,
  GraduationCap,
  Plus,
  Search,
  Settings,
  Users,
} from 'lucide-react'

import { Badge, Pagination, useTablePagination } from '@/components/shared'
import type { Student as ApiStudent } from '@/lib/api/endpoints'
import {
  admissionLetters,
  applications,
  departmentToFaculty,
  feeBalances,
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
  unitRegistrations,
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
    const lines = [columns.map((c) => c.label), ...filtered.map((row) => columns.map((c) => c.text(row)))]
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
  const balance = student ? feeBalances.find((b) => b.admission === admission) : undefined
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
            <div><span>Invoiced (semester)</span><strong>KES {money(balance?.invoiced ?? 0)}</strong></div>
            <div><span>Paid</span><strong>KES {money(balance?.paid ?? 0)} · {balance?.percentPaid ?? 0}%</strong></div>
            <div><span>Balance</span><strong>KES {money(balance?.balance ?? 0)}</strong></div>
            <div><span>Eligibility</span>{balance?.thresholdMet
              ? <Badge tone="green">Met — eligible for full registration</Badge>
              : <Badge tone="amber">Below threshold — registration approval blocked</Badge>}</div>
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
/* Admitted students                                                    */
/* ------------------------------------------------------------------ */

export function StudentsPage({ role }: PageProps) {
  // Business Central is the source. The admission record supplies the programme and
  // year; the standard Customer behind it supplies identity and contact details, so
  // the screen never keeps a second copy of a person's name.
  const { status, data, error, reload } = useApi(() => api.students.list({ top: 100 }), [])
  const rows = data?.items ?? []
  const [viewing, setViewing] = useState<ApiStudent | null>(null)

  const programmeOptions = Array.from(
    new Set(rows.map((student) => student.programmeCode).filter((code): code is string => Boolean(code))),
  )

  return (
    <TablePage
      eyebrow="Registry"
      title="Admitted students"
      subtitle={
        status === 'ready'
          ? rows.length + ' admitted student records from Business Central.'
          : 'Admitted students are read from Business Central.'
      }
    >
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
            text: (s) => (s.blocked ? 'Blocked' : 'Active'),
            render: (s: ApiStudent) => (
              <Badge tone={s.blocked ? 'red' : 'green'}>{s.blocked ? 'Blocked' : 'Active'}</Badge>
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
      {viewing && <StudentRecordModal student={viewing} onClose={() => setViewing(null)} />}
    </TablePage>
  )
}

/** One student as Business Central stores it: admission record + Customer. */
function StudentRecordModal({ student, onClose }: { student: ApiStudent; onClose: () => void }) {
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <h2>{student.customer?.name ?? student.firstName + ' ' + student.lastName}</h2>
        <p>{student.no} · {student.programmeCode ?? 'no programme'}</p>
        <div className="detail-list reg-detail">
          <div><span>Email</span><strong>{student.customer?.email || student.email || '—'}</strong></div>
          <div><span>Phone</span><strong>{student.customer?.phoneNo || student.phoneNo || '—'}</strong></div>
          <div><span>Customer No.</span><strong>{student.customerNo ?? '—'}</strong></div>
          <div><span>Academic year</span><strong>{student.academicYearCode ?? '—'}</strong></div>
          <div><span>Application No.</span><strong>{student.applicationNo ?? '—'}</strong></div>
          <div><span>Admission date</span><strong>{student.admissionDate ?? '—'}</strong></div>
          <div><span>Blocked</span><strong>{student.blocked ? 'Yes' : 'No'}</strong></div>
        </div>
        <div className="status-actions">
          <button className="button outline" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}

export function LecturersPage({ role }: PageProps) {
  const rows = useMemo(() => scopeRows(lecturers, role), [role])
  const [viewing, setViewing] = useState<string | null>(null)
  return (
    <TablePage eyebrow="Academic setup" title="Lecturers" subtitle={`${rows.length} lecturers visible for your access level.`}>
      <RecordTable
        rows={rows}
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
  const rows = useMemo(() => scopeRows(programs, role), [role])
  return (
    <TablePage eyebrow="Academic setup" title="Programs" subtitle={`${rows.length} programs for your access level.`}>
      <RecordTable
        rows={rows}
        keyOf={(p) => p.code}
        searchPlaceholder="Search by program name or code…"
        searchOf={(p) => `${p.name} ${p.code} ${p.department} ${p.faculty}`}
        exportName="programs"
        filters={[
          { ariaLabel: 'Filter by department', options: statusOptions(['School of Computing', 'School of Business', 'School of Nursing', 'School of Agriculture', 'School of Law'], 'All departments'), predicate: (p, v) => v.startsWith('All') || p.department === v },
          { ariaLabel: 'Filter by faculty', options: statusOptions(['Faculty of Science, Engineering & Technology', 'Faculty of Business & Economics', 'Faculty of Health Sciences', 'Faculty of Law'], 'All faculties'), predicate: (p, v) => v.startsWith('All') || p.faculty === v },
        ]}
        columns={[
          { label: 'Code', text: (p) => p.code, render: (p) => <strong>{p.code}</strong> },
          { label: 'Program', text: (p) => p.name, render: (p) => p.name },
          { label: 'Department', text: (p) => p.department, render: (p) => p.department },
          { label: 'Faculty', text: (p) => p.faculty, render: (p) => p.faculty },
          { label: 'Duration', text: (p) => p.duration, render: (p) => <span>{p.duration}<span className="cell-sub">{p.level}</span></span> },
          { label: 'Enrolment', text: (p) => `${p.enrolled}/${p.capacity}`, render: (p) => <span>{p.enrolled} enrolled<span className="cell-sub">capacity {p.capacity}</span></span> },
          { label: 'Status', text: (p) => p.status, render: (p) => <Badge tone={p.status === 'Active' ? 'green' : 'neutral'}>{p.status}</Badge> },
        ]}
      />
    </TablePage>
  )
}

/* ------------------------------------------------------------------ */
/* Program units                                                        */
/* ------------------------------------------------------------------ */

export function UnitsPage({ role }: PageProps) {
  const rows = useMemo(() => scopeRows(units, role), [role])
  return (
    <TablePage eyebrow="Academic setup" title="Program units" subtitle={`${rows.length} units for your access level.`}>
      <RecordTable
        rows={rows}
        keyOf={(u) => u.code}
        searchPlaceholder="Search by unit code, title or lecturer…"
        searchOf={(u) => `${u.code} ${u.title} ${u.program} ${u.lecturer}`}
        exportName="program-units"
        filters={[
          { ariaLabel: 'Filter by program', options: statusOptions(programOptions, 'All programs'), predicate: (u, v) => v.startsWith('All') || u.program === v },
          { ariaLabel: 'Filter by year of study', options: statusOptions(['1', '2', '3', '4'], 'All years'), predicate: (u, v) => v.startsWith('All') || String(u.yearOfStudy) === v },
          { ariaLabel: 'Filter by semester', options: statusOptions(['1', '2'], 'All semesters'), predicate: (u, v) => v.startsWith('All') || String(u.semester) === v },
          { ariaLabel: 'Filter by status', options: statusOptions(['Active', 'Inactive'], 'All statuses'), predicate: (u, v) => v.startsWith('All') || u.status === v },
        ]}
        columns={[
          { label: 'Code', text: (u) => u.code, render: (u) => <strong>{u.code}</strong> },
          { label: 'Unit title', text: (u) => u.title, render: (u) => <strong>{u.title}</strong> },
          { label: 'Program', text: (u) => u.program, render: (u) => u.program },
          { label: 'Lecturer', text: (u) => u.lecturer, render: (u) => u.lecturer },
          { label: 'Stage', text: (u) => `Year ${u.yearOfStudy} · Sem ${u.semester}`, render: (u) => <span>Year {u.yearOfStudy} · Sem {u.semester}<span className="cell-sub">{u.credit} credits</span></span> },
          { label: 'Enrolment', text: (u) => `${u.enrolled}/${u.capacity}`, render: (u) => <span>{u.enrolled} enrolled<span className="cell-sub">capacity {u.capacity}</span></span> },
          { label: 'Status', text: (u) => u.status, render: (u) => <Badge tone={u.status === 'Active' ? 'green' : 'neutral'}>{u.status}</Badge> },
        ]}
      />
    </TablePage>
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
  if (!year || !month || !day) return value

  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * Academic years — the first screen connected to Business Central.
 *
 * It reads AL API page 50184 through `GET /api/v1/academic-years`, so the rows are
 * what the university has actually stored. The columns the mock showed that AL
 * does not keep (semester count, intakes, the open/planned flag) are gone rather
 * than left permanently empty; they are recorded in the parity matrix as AL gaps.
 */
export function AcademicYearsPage() {
  const { status, data, error, reload } = useApi(() => api.academicYears.list({ top: 100 }), [])

  const rows = data?.items ?? []
  const page = data?.page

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
    >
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
        ]}
      />
    </TablePage>
  )
}

export function SemestersPage() {
  return (
    <TablePage eyebrow="Academic setup" title="Semesters" subtitle="Teaching terms with their registration deadlines.">
      <RecordTable
        rows={semesterTerms}
        keyOf={(s) => s.term}
        searchPlaceholder="Search semesters…"
        searchOf={(s) => s.term}
        columns={[
          { label: 'Semester', text: (s) => s.term, render: (s) => <strong>{s.term}</strong> },
          { label: 'Starts', text: (s) => s.starts, render: (s) => s.starts },
          { label: 'Ends', text: (s) => s.ends, render: (s) => s.ends },
          { label: 'Registration closes', text: (s) => s.registrationCloses, render: (s) => s.registrationCloses },
          { label: 'Status', text: (s) => s.status, render: (s) => <Badge tone={s.status === 'Open' ? 'green' : s.status === 'Scheduled' ? 'amber' : 'neutral'}>{s.status}</Badge> },
        ]}
      />
    </TablePage>
  )
}

/* ------------------------------------------------------------------ */
/* Semester registration                                                */
/* ------------------------------------------------------------------ */

export function SemesterRegistrationsPage({ role }: PageProps) {
  const [records, setRecords] = useState(semesterRegistrations)
  const [banner, setBanner] = useState<string | null>(null)
  const canManage = role === 'Registrar' || role === 'System Administrator'
  const rows = useMemo(() => scopeRows(records, role), [records, role])

  const flash = (message: string) => {
    setBanner(message)
    window.setTimeout(() => setBanner(null), 4000)
  }

  const decide = (ref: string, status: 'Approved' | 'Rejected', name: string) => {
    flash(`${name}'s semester registration was ${status.toLowerCase()} (UI demo). Records reset on refresh.`)
    setRecords((list) => list.map((r) => (r.ref === ref ? { ...r, status } : r)))
  }

  return (
    <TablePage
      eyebrow="Registration"
      title="Semester registration"
      subtitle={`${rows.length} semester registrations for your access level.`}
      action={canManage ? <button className="button primary" onClick={() => flash('Semester registration for 2026/27 is already open for all programs (UI demo).')}><Plus /> Open registration</button> : undefined}
    >
      {banner && <div className="success-banner inline-banner"><Check /> {banner}</div>}
      <RecordTable
        rows={rows}
        keyOf={(r) => r.ref}
        searchPlaceholder="Search by name, admission no. or program…"
        searchOf={(r) => `${r.name} ${r.admission} ${r.program} ${r.ref}`}
        exportName="semester-registrations"
        filters={[
          { ariaLabel: 'Filter by program', options: statusOptions(programOptions, 'All programs'), predicate: (r, v) => v.startsWith('All') || r.program === v },
          { ariaLabel: 'Filter by academic year', options: statusOptions(['2026/27', '2025/26'], 'All academic years'), predicate: (r, v) => v.startsWith('All') || r.academicYear === v },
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
          { label: 'Semester', text: (r) => `Sem ${r.semester} · ${r.academicYear}`, render: (r) => <span>Sem {r.semester} · {r.academicYear}<span className="cell-sub">{r.units} units</span></span> },
          { label: 'Submitted', text: (r) => r.submitted, render: (r) => r.submitted },
          { label: 'Status', text: (r) => r.status, render: (r) => <Badge tone={r.status === 'Approved' ? 'green' : r.status === 'Pending' ? 'amber' : r.status === 'Deferred' ? 'blue' : 'red'}>{r.status}</Badge> },
          {
            label: 'Actions', text: () => '', render: (r) => canManage && r.status === 'Pending' ? (
              <div className="action-buttons">
                <button className="view-button approve" onClick={() => decide(r.ref, 'Approved', r.name)}>Approve</button>
                <button className="view-button reject" onClick={() => decide(r.ref, 'Rejected', r.name)}>Reject</button>
              </div>
            ) : <span className="cell-sub">—</span>,
          },
        ]}
      />
    </TablePage>
  )
}

/* ------------------------------------------------------------------ */
/* Unit registration                                                    */
/* ------------------------------------------------------------------ */

export function UnitRegistrationsPage({ role }: PageProps) {
  const [records, setRecords] = useState(unitRegistrations)
  const [banner, setBanner] = useState<string | null>(null)
  const canManage = role === 'Registrar' || role === 'System Administrator'
  const rows = useMemo(() => scopeRows(records, role), [records, role])
  const scope = scopeForRole(role)

  const flash = (message: string) => {
    setBanner(message)
    window.setTimeout(() => setBanner(null), 4000)
  }

  const decide = (ref: string, status: 'Approved' | 'Rejected', name: string, unit: string) => {
    flash(`${name}'s registration for ${unit} was ${status.toLowerCase()} (UI demo). Records reset on refresh.`)
    setRecords((list) => list.map((r) => (r.ref === ref ? { ...r, status } : r)))
  }

  return (
    <TablePage eyebrow="Registration" title="Unit registration" subtitle={`${rows.length} unit registrations for your access level.`}>
      {banner && <div className="success-banner inline-banner"><Check /> {banner}</div>}
      <RecordTable
        rows={rows}
        keyOf={(r) => r.ref}
        searchPlaceholder="Search by student, unit code or program…"
        searchOf={(r) => `${r.name} ${r.admission} ${r.unit} ${r.unitTitle} ${r.program}`}
        exportName="unit-registrations"
        filters={[
          { ariaLabel: 'Filter by program', options: statusOptions(programOptions, 'All programs'), predicate: (r, v) => v.startsWith('All') || r.program === v },
          { ariaLabel: 'Filter by status', options: statusOptions(['Approved', 'Pending', 'Rejected'], 'All statuses'), predicate: (r, v) => v.startsWith('All') || r.status === v },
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
          { label: 'Unit', text: (r) => r.unit, render: (r) => <strong>{r.unit}</strong> },
          { label: 'Program', text: (r) => r.program, render: (r) => r.program },
          { label: 'Academic year', text: (r) => r.academicYear, render: (r) => <span>{r.academicYear}<span className="cell-sub">{r.date}</span></span> },
          { label: 'Status', text: (r) => r.status, render: (r) => <Badge tone={r.status === 'Approved' ? 'green' : r.status === 'Pending' ? 'amber' : 'red'}>{r.status}</Badge> },
          {
            label: 'Actions', text: () => '', render: (r) => canManage && r.status === 'Pending' ? (
              <div className="action-buttons">
                <button className="view-button approve" onClick={() => decide(r.ref, 'Approved', r.name, r.unit)}>Approve</button>
                <button className="view-button reject" onClick={() => decide(r.ref, 'Rejected', r.name, r.unit)}>Reject</button>
              </div>
            ) : <span className="cell-sub">{canManage ? '—' : `View only${scope.department ? ` · ${scope.department}` : ''}`}</span>,
          },
        ]}
      />
    </TablePage>
  )
}

/* ------------------------------------------------------------------ */
/* Finance: charges, payments, balances                                  */
/* ------------------------------------------------------------------ */

export function ChargesPage({ role }: PageProps) {
  const [records, setRecords] = useState(studentCharges)
  const [banner, setBanner] = useState<string | null>(null)
  const isFinanceUser = role === 'Finance Officer' || role === 'System Administrator'
  const rows = useMemo(() => scopeRows(records, role), [records, role])

  const flash = (message: string) => {
    setBanner(message)
    window.setTimeout(() => setBanner(null), 4000)
  }

  return (
    <TablePage
      eyebrow="Finance"
      title="Student charges"
      subtitle={isFinanceUser ? 'Fee charges posted to student accounts.' : 'Fee charges on your account. Payments are handled by the Finance Office.'}
      action={isFinanceUser ? (
        <button className="button primary" onClick={() => {
          const target = students[(records.length * 7) % students.length]
          setRecords((list) => [
            { ref: `CHG-2026-${String(399 - records.length)}`, admission: target.admission, name: target.name, program: target.program, department: target.department, charge: 'Hostel fee', semester: `Sem ${target.semester} · ${target.year}`, amount: 9_000, date: '27 Oct 2026', status: 'Pending' as const },
            ...list,
          ])
          flash(`Hostel charge of KES 9,000 posted to ${target.name}'s account (UI demo).`)
        }}><Plus /> Post charge</button>
      ) : undefined}
    >
      {banner && <div className="success-banner inline-banner"><Check /> {banner}</div>}
      <RecordTable
        rows={rows}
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
  const [records, setRecords] = useState(feePayments)
  const [banner, setBanner] = useState<string | null>(null)
  const isFinanceUser = role === 'Finance Officer' || role === 'System Administrator'
  const rows = useMemo(() => scopeRows(records, role), [records, role])

  const flash = (message: string) => {
    setBanner(message)
    window.setTimeout(() => setBanner(null), 4000)
  }

  return (
    <TablePage
      eyebrow="Finance"
      title="Fee payments"
      subtitle={isFinanceUser ? 'Record and reconcile student fee payments.' : 'Your fee payments and their receipt status.'}
      action={isFinanceUser ? (
        <button className="button primary" onClick={() => {
          const target = students[(records.length * 5) % students.length]
          setRecords((list) => [
            { ref: `PAY-2026-${1991 + records.length}`, admission: target.admission, name: target.name, program: target.program, department: target.department, detail: `Semester fee · ${target.program}`, amount: 41_250, method: 'M-Pesa', date: '27 Oct 2026', status: 'Paid' },
            ...list,
          ])
          flash(`Payment PAY-2026-${1991 + records.length} recorded for ${target.name} (UI demo) and their balance updated.`)
        }}><Plus /> Record payment</button>
      ) : undefined}
    >
      {banner && <div className="success-banner inline-banner"><Check /> {banner}</div>}
      <RecordTable
        rows={rows}
        keyOf={(p) => `${p.ref}-${p.admission}`}
        searchPlaceholder="Search by student, ref or payment method…"
        searchOf={(p) => `${p.name} ${p.admission} ${p.ref} ${p.method} ${p.detail}`}
        exportName="fee-payments"
        filters={[
          { ariaLabel: 'Filter by payment method', options: statusOptions(['M-Pesa', 'Bank transfer', 'Card', 'Cheque'], 'All methods'), predicate: (p, v) => v.startsWith('All') || p.method === v },
          { ariaLabel: 'Filter by status', options: statusOptions(['Paid', 'Pending', 'Open'], 'All statuses'), predicate: (p, v) => v.startsWith('All') || p.status === v },
        ]}
        columns={[
          { label: 'Receipt', text: (p) => p.ref, render: (p) => <strong>{p.ref}</strong> },
          {
            label: 'Student', text: (p) => p.name, render: (p) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(p.name)}</div>
                <div><strong>{p.name}</strong><span>{p.admission}</span></div>
              </div>
            ),
          },
          { label: 'Detail', text: (p) => p.detail, render: (p) => <span>{p.detail}<span className="cell-sub">{p.program}</span></span> },
          { label: 'Amount', text: (p) => `KES ${money(p.amount)}`, render: (p) => <strong>KES {money(p.amount)}</strong> },
          { label: 'Method', text: (p) => p.method, render: (p) => p.method },
          { label: 'Date', text: (p) => p.date, render: (p) => p.date },
          { label: 'Status', text: (p) => p.status, render: (p) => <Badge tone={p.status === 'Paid' ? 'green' : p.status === 'Pending' ? 'amber' : 'neutral'}>{p.status}</Badge> },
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
        rows={scopeRows(feeBalances, role)}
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

export function ApplicationsRegisterPage({ role }: PageProps) {
  const scoped = useMemo(() => scopeRows(applications.map((a) => ({ ...a, department: programToDepartment(a.program) })), role, true), [role])
  const pending = scoped.filter((a) => a.status === 'Pending').length
  const approved = scoped.filter((a) => a.status === 'Approved').length
  return (
    <TablePage eyebrow="Reports" title="Applications register" subtitle="Full register of submitted admission applications.">
      <div className="stat-grid stat-grid-4">
        <div className="stat-card blue"><div className="stat-top"><span>Total applications</span><FileText /></div><strong>{scoped.length}</strong><div className="stat-note">in register</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Approved</span><Check /></div><strong>{approved}</strong><div className="stat-note">passed review</div></div>
        <div className="stat-card amber"><div className="stat-top"><span>Pending</span><ClipboardCheck /></div><strong>{pending}</strong><div className="stat-note">awaiting decision</div></div>
      </div>
      <RecordTable
        rows={scoped}
        keyOf={(a) => a.no}
        searchPlaceholder="Search the register by name, application no. or program…"
        searchOf={(a) => `${a.no} ${a.name} ${a.program}`}
        exportName="applications-register"
        filters={[
          { ariaLabel: 'Filter by program', options: statusOptions(programOptions, 'All programs'), predicate: (a, v) => v.startsWith('All') || a.program === v },
          { ariaLabel: 'Filter by status', options: statusOptions(['Pending', 'Under Review', 'Approved', 'Rejected'], 'All statuses'), predicate: (a, v) => v.startsWith('All') || a.status === v },
        ]}
        columns={[
          { label: 'Application', text: (a) => a.no, render: (a) => <strong>{a.no}</strong> },
          {
            label: 'Applicant', text: (a) => a.name, render: (a) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(a.name)}</div>
                <div><strong>{a.name}</strong><span>{a.gender}</span></div>
              </div>
            ),
          },
          { label: 'Program', text: (a) => a.program, render: (a) => a.program },
          { label: 'Intake', text: (a) => `${a.intake} · ${a.year}`, render: (a) => <span>{a.intake} <span className="cell-sub">{a.year}</span></span> },
          { label: 'Fee', text: (a) => a.fee, render: (a) => <Badge tone={a.fee === 'Paid' ? 'green' : 'amber'}>{a.fee}</Badge> },
          { label: 'Status', text: (a) => a.status, render: (a) => <Badge tone={a.status === 'Approved' ? 'green' : a.status === 'Under Review' ? 'blue' : a.status === 'Rejected' ? 'red' : 'amber'}>{a.status}</Badge> },
          { label: 'Submitted', text: (a) => a.date, render: (a) => a.date },
        ]}
      />
    </TablePage>
  )
}

export function ApprovalStatusPage({ role }: PageProps) {
  const scoped = useMemo(() => scopeRows(workflowApplications, role), [role])
  const byStage = (prefix: string) => scoped.filter((a) => a.status.startsWith(prefix)).length
  return (
    <TablePage eyebrow="Reports" title="Approval status" subtitle="Where each application stands in the sequential approval workflow.">
      <div className="stat-grid stat-grid-4">
        <div className="stat-card amber"><div className="stat-top"><span>At HOD stage</span><ClipboardCheck /></div><strong>{byStage('Pending HOD')}</strong><div className="stat-note">awaiting first review</div></div>
        <div className="stat-card purple"><div className="stat-top"><span>At Dean stage</span><FileSignature /></div><strong>{byStage('Pending Dean')}</strong><div className="stat-note">awaiting final approval</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Approved / Admitted</span><Check /></div><strong>{scoped.filter((a) => a.status === 'Approved' || a.status === 'Admitted' || a.status === 'Pending VC Signature').length}</strong><div className="stat-note">workflow passed</div></div>
        <div className="stat-card red"><div className="stat-top"><span>Stopped / Returned</span><AlertCircle /></div><strong>{scoped.filter((a) => a.status === 'Rejected' || a.status === 'Returned for Correction').length}</strong><div className="stat-note">with applicants or closed</div></div>
      </div>
      <RecordTable
        rows={scoped}
        keyOf={(a) => a.no}
        searchPlaceholder="Search by name, application no. or program…"
        searchOf={(a) => `${a.no} ${a.name} ${a.program} ${a.status}`}
        exportName="approval-status"
        filters={[
          { ariaLabel: 'Filter by workflow status', options: statusOptions(['Pending HOD Approval', 'Pending Dean Approval', 'Approved', 'Admitted', 'Pending VC Signature', 'Signed', 'Rejected', 'Returned for Correction'], 'All statuses'), predicate: (a, v) => v.startsWith('All') || a.status === v },
          { ariaLabel: 'Filter by department', options: statusOptions(['School of Computing', 'School of Business', 'School of Nursing', 'School of Agriculture', 'School of Law'], 'All departments'), predicate: (a, v) => v.startsWith('All') || a.department === v },
        ]}
        columns={[
          { label: 'Application', text: (a) => a.no, render: (a) => <strong>{a.no}</strong> },
          {
            label: 'Applicant', text: (a) => a.name, render: (a) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(a.name)}</div>
                <div><strong>{a.name}</strong><span>{a.department}</span></div>
              </div>
            ),
          },
          { label: 'Program', text: (a) => a.program, render: (a) => a.program },
          { label: 'Stage history', text: (a) => a.history.map((h) => `${h.stage} ${h.action}`).join('; '), render: (a) => <span>{a.history.map((h) => `${h.stage} ${h.action}`).join(' → ') || '—'}</span> },
          { label: 'Status', text: (a) => a.status, render: (a) => <Badge tone={workflowStatusTone(a.status)}>{a.status}</Badge> },
        ]}
      />
    </TablePage>
  )
}

export function AdmissionsReportPage({ role }: PageProps) {
  const scoped = useMemo(() => scopeRows(applications.map((a) => ({ ...a, department: programToDepartment(a.program) })), role, true), [role])
  const female = scoped.filter((a) => a.gender === 'Female').length
  const male = scoped.filter((a) => a.gender === 'Male').length
  return (
    <TablePage eyebrow="Reports" title="Admissions report" subtitle="Admissions summary by status and gender distribution.">
      <div className="stat-grid stat-grid-4">
        <div className="stat-card blue"><div className="stat-top"><span>Applications</span><FileText /></div><strong>{scoped.length}</strong><div className="stat-note">this report scope</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Approved</span><Check /></div><strong>{scoped.filter((a) => a.status === 'Approved').length}</strong><div className="stat-note">final decisions</div></div>
        <div className="stat-card purple"><div className="stat-top"><span>Female</span><Users /></div><strong>{female}</strong><div className="stat-note">gender distribution</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Male</span><Users /></div><strong>{male}</strong><div className="stat-note">gender distribution</div></div>
      </div>
      <RecordTable
        rows={scoped}
        keyOf={(a) => a.no}
        searchPlaceholder="Search by name, program or gender…"
        searchOf={(a) => `${a.no} ${a.name} ${a.program} ${a.gender} ${a.status}`}
        exportName="admissions-report"
        filters={[
          { ariaLabel: 'Filter by gender', options: statusOptions(['Female', 'Male'], 'All genders'), predicate: (a, v) => v.startsWith('All') || a.gender === v },
          { ariaLabel: 'Filter by program', options: statusOptions(programOptions, 'All programs'), predicate: (a, v) => v.startsWith('All') || a.program === v },
        ]}
        columns={[
          { label: 'Application', text: (a) => a.no, render: (a) => <strong>{a.no}</strong> },
          {
            label: 'Applicant', text: (a) => a.name, render: (a) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(a.name)}</div>
                <div><strong>{a.name}</strong><span>{a.gender}</span></div>
              </div>
            ),
          },
          { label: 'Program', text: (a) => a.program, render: (a) => a.program },
          { label: 'Intake', text: (a) => `${a.intake} · ${a.year}`, render: (a) => a.intake },
          { label: 'Fee', text: (a) => a.fee, render: (a) => <Badge tone={a.fee === 'Paid' ? 'green' : 'amber'}>{a.fee}</Badge> },
          { label: 'Status', text: (a) => a.status, render: (a) => <Badge tone={a.status === 'Approved' ? 'green' : a.status === 'Under Review' ? 'blue' : a.status === 'Rejected' ? 'red' : 'amber'}>{a.status}</Badge> },
        ]}
      />
    </TablePage>
  )
}

export function RegistrationReportPage({ role }: PageProps) {
  const scoped = useMemo(() => scopeRows(semesterRegistrations, role), [role])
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
  const scopes = useMemo(() => scopeRows(feeBalances, role), [role])
  const collected = scopeRows(feePayments, role).reduce((sum, p) => sum + (p.amount || 0), 0)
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

export function AdmissionLettersPage({ role }: PageProps) {
  const rows = useMemo(() => scopeRows(admissionLetters.map((l) => ({ ...l, faculty: l.faculty, department: programToDepartment(l.program) })), role, true), [role])
  return (
    <TablePage eyebrow="Admissions" title="Admission letters" subtitle="Prepared admission letters and their signature status.">
      <RecordTable
        rows={rows}
        keyOf={(l) => l.ref}
        searchPlaceholder="Search by applicant, letter ref or program…"
        searchOf={(l) => `${l.ref} ${l.applicationNo} ${l.applicant} ${l.program}`}
        exportName="admission-letters"
        filters={[
          { ariaLabel: 'Filter by status', options: statusOptions(['Pending VC Signature', 'Signed'], 'All statuses'), predicate: (l, v) => v.startsWith('All') || l.status === v },
          { ariaLabel: 'Filter by faculty', options: statusOptions(['Faculty of Science, Engineering & Technology', 'Faculty of Business & Economics', 'Faculty of Health Sciences', 'Faculty of Law'], 'All faculties'), predicate: (l, v) => v.startsWith('All') || l.faculty === v },
        ]}
        columns={[
          { label: 'Letter', text: (l) => l.ref, render: (l) => <strong>{l.ref}</strong> },
          {
            label: 'Applicant', text: (l) => l.applicant, render: (l) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(l.applicant)}</div>
                <div><strong>{l.applicant}</strong><span>{l.applicationNo}</span></div>
              </div>
            ),
          },
          { label: 'Admission no.', text: (l) => l.admissionNo, render: (l) => l.admissionNo },
          { label: 'Program', text: (l) => l.program, render: (l) => l.program },
          { label: 'Reporting', text: (l) => l.reportingDate, render: (l) => <span>{l.reportingDate}<span className="cell-sub">{l.intake} · {l.academicYear}</span></span> },
          { label: 'Status', text: (l) => l.status, render: (l) => <Badge tone={l.status === 'Signed' ? 'green' : 'amber'}>{l.status}</Badge> },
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

const SETTINGS_TAGS = ['Enable two-factor authentication', 'Send email notifications on approvals', 'Lock academic records after registration closes', 'Publish admission letters on approval'] as const

export function SystemSettingsPage() {
  const [values, setValues] = useState(() => Object.fromEntries(SETTINGS_TAGS.map((t) => [t, t.startsWith('Lock') ? false : true])) as Record<string, boolean>)
  const [banner, setBanner] = useState<string | null>(null)
  const toggle = (tag: string) => setValues((prev) => ({ ...prev, [tag]: !prev[tag] }))
  const save = () => {
    setBanner('Settings saved to this browser session (UI demo).')
    window.setTimeout(() => setBanner(null), 4000)
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administration</p>
          <h2>System settings</h2>
          <p className="muted">Global preferences for the admissions and registration modules. Demo only — values persist for this session.</p>
        </div>
        <button className="button primary" onClick={save}><Settings /> Save changes</button>
      </div>
      {banner && <div className="success-banner inline-banner"><Check /> {banner}</div>}
      <section className="panel">
        <div className="panel-heading"><div><h3>Module preferences</h3><p className="muted">These toggles drive how the prototype behaves in this session.</p></div></div>
        <div className="settings-list">
          {SETTINGS_TAGS.map((tag) => (
            <label key={tag} className="settings-row">
              <div>
                <strong>{tag}</strong>
                <p className="muted">Applies across every role in this demo.</p>
              </div>
              <input type="checkbox" checked={values[tag]} onChange={() => toggle(tag)} />
            </label>
          ))}
        </div>
      </section>
    </>
  )
}
