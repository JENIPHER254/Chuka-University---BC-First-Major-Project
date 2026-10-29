/**
 * Department / Faculty workspace for the Head of Department and Dean roles.
 *
 * Gives each role a tailored, scoped view of the students, lecturers,
 * applications, program/unit setup, registrations, fee eligibility and
 * department-level reports they are responsible for (frontend demo scoping only
 * — real authorization happens server-side when the API exists).
 */
'use client'

import { useMemo, useState } from 'react'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  PenLine,
  Users,
  XCircle,
} from 'lucide-react'

import { Badge, Pagination, useTablePagination } from '@/components/shared'
import { StudentProfileModal, LecturerProfileModal, RecordTable } from '@/components/records-pages'
import { ApplicationTable, ReviewDetailModal, Toolbar, useAppFilter } from '@/components/approval-workspace'
import {
  deanFaculty,
  departmentToFaculty,
  hodDepartment,
  lecturers,
  programs,
  semesterRegistrations,
  students,
  units,
  unitRegistrations,
  workflowApplications,
  workflowStatusTone,
  FEE_THRESHOLD_PERCENT,
  type FeeBalance,
  type Student,
  type WorkflowApplication,
  type WorkflowStatus,
} from '@/lib/mock-data'
import { toRole } from '@/lib/roles'

type PageSetter = (page: string) => void
const initials = (name: string) => name.split(' ').map((part) => part[0]).join('').toUpperCase().slice(0, 2)
const money = (n: number) => n.toLocaleString('en-US')

const TABS = ['Overview', 'Students', 'Lecturers', 'Applications', 'Programs & units', 'Registrations', 'Fee eligibility', 'Reports'] as const
type Tab = (typeof TABS)[number]

export function DepartmentWorkspace({ role, userName, setPage }: { role: string; userName: string; setPage: PageSetter }) {
  const isHod = toRole(role) === 'Head of Department'
  const effectiveRole = isHod ? 'Head of Department' : 'Dean'
  const scopeLabel = isHod ? hodDepartment : deanFaculty
  const [tab, setTab] = useState<Tab>('Overview')

  /* Current department/faculty snapshot, filtered once per render. */
  const deptStudents = useMemo(() => students.filter((s) => (isHod ? s.department === hodDepartment : s.faculty === deanFaculty)), [isHod])
  const deptLecturers = useMemo(() => lecturers.filter((l) => (isHod ? l.department === hodDepartment : l.faculty === deanFaculty)), [isHod])
  const deptApps = useMemo(() => workflowApplications.filter((a) => (isHod ? a.department === hodDepartment : a.faculty === deanFaculty)), [isHod])
  const deptPrograms = useMemo(() => programs.filter((p) => (isHod ? p.department === hodDepartment : p.faculty === deanFaculty)), [isHod])
  const deptUnits = useMemo(() => units.filter((u) => (isHod ? u.department === hodDepartment : departmentToFaculty(u.department) === deanFaculty)), [isHod])
  const deptSemReg = useMemo(() => semesterRegistrations.filter((r) => {
    if (isHod) return r.department === hodDepartment
    return r.department && departmentToFaculty(r.department) === deanFaculty
  }), [isHod])
  const deptUnitReg = useMemo(() => unitRegistrations.filter((r) => {
    if (isHod) return r.department === hodDepartment
    return r.department && departmentToFaculty(r.department) === deanFaculty
  }), [isHod])
  // Fee balances are finance data: they come from Business Central, never from a
  // frontend fixture. Empty until the finance read endpoints are wired.
  const deptBalances = useMemo<FeeBalance[]>(() => [], [])

  const gender = (genderValue: string) => deptStudents.filter((s) => s.gender === genderValue).length
  const awaiting = deptApps.filter((a) => a.status === (isHod ? 'Pending HOD Approval' : 'Pending Dean Approval'))
  const belowThreshold = deptBalances.filter((b) => !b.thresholdMet)

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">{scopeLabel} · {isHod ? 'Department' : 'Faculty'} workspace</p>
          <h2>{isHod ? 'Department overview' : 'Faculty overview'}</h2>
          <p className="muted">
            {isHod
              ? `Everything happening inside ${hodDepartment}: students, lecturers, applications, registrations and fee eligibility.`
              : `Faculty-level oversight of ${deanFaculty}: students, lecturers, applications, registrations and fee eligibility.`}
          </p>
        </div>
        <Badge tone="amber">{awaiting.length} awaiting your {isHod ? 'review' : 'approval'}</Badge>
      </div>

      <div className="tab-row workspace-tabs">
        {TABS.map((name) => (
          <button key={name} className={`tab-chip ${tab === name ? 'active' : ''}`} onClick={() => setTab(name)}>{name}</button>
        ))}
      </div>

      {tab === 'Overview' && (
        <OverviewTab
          isHod={isHod}
          deptStudents={deptStudents}
          deptLecturers={deptLecturers}
          awaiting={awaiting}
          belowThreshold={belowThreshold}
          gender={{ female: gender('Female'), male: gender('Male') }}
          deptApps={deptApps}
          onReview={() => setTab('Applications')}
          onStudents={() => setTab('Students')}
          onRegistrations={() => setPage('Registration Report')}
          userName={userName}
        />
      )}
      {tab === 'Students' && <StudentsTab rows={deptStudents} />}
      {tab === 'Lecturers' && <LecturersTab rows={deptLecturers} />}
      {tab === 'Applications' && <ApplicationsTab rows={deptApps} isHod={isHod} userName={userName} />}
      {tab === 'Programs & units' && (
        <>
          <section className="panel table-panel full-panel">
            <div className="panel-heading"><div><h3>Programs {isHod ? 'offered by your department' : 'in your faculty'}</h3><p className="muted">{deptPrograms.length} programs.</p></div></div>
            <ProgramsTable rows={deptPrograms} />
          </section>
          <section className="panel table-panel full-panel">
            <div className="panel-heading"><div><h3>Units {isHod ? 'assigned to your department' : 'in your faculty'}</h3><p className="muted">{deptUnits.length} units.</p></div></div>
            <UnitsTable rows={deptUnits} />
          </section>
        </>
      )}
      {tab === 'Registrations' && (
        <>
          <section className="panel table-panel full-panel">
            <div className="panel-heading"><div><h3>Semester registrations</h3><p className="muted">{deptSemReg.length} records. Approval of pending rows is handled by the registry.</p></div></div>
            <SemRegTable rows={deptSemReg} />
          </section>
          <section className="panel table-panel full-panel">
            <div className="panel-heading"><div><h3>Unit registrations</h3><p className="muted">{deptUnitReg.length} records for {isHod ? hodDepartment : deanFaculty}.</p></div></div>
            <UnitRegTable rows={deptUnitReg} />
          </section>
        </>
      )}
      {tab === 'Fee eligibility' && <FeeEligibilityTab rows={deptBalances} />}
      {tab === 'Reports' && <ReportsTab isHod={isHod} deptApps={deptApps} deptStudents={deptStudents} deptSemReg={deptSemReg} setPage={setPage} />}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Overview tab                                                         */
/* ------------------------------------------------------------------ */

function OverviewTab({ isHod, deptStudents, deptLecturers, awaiting, belowThreshold, gender, deptApps, onReview, onStudents, onRegistrations, userName }: {
  isHod: boolean
  deptStudents: Student[]
  deptLecturers: typeof lecturers
  awaiting: WorkflowApplication[]
  belowThreshold: FeeBalance[]
  gender: { female: number; male: number }
  deptApps: WorkflowApplication[]
  onReview: () => void
  onStudents: () => void
  onRegistrations: () => void
  userName: string
}) {
  const femalePct = deptStudents.length ? Math.round((gender.female / deptStudents.length) * 100) : 0
  return (
    <>
      <div className="stat-grid">
        <div className="stat-card blue"><div className="stat-top"><span>{isHod ? 'Department' : 'Faculty'} students</span><GraduationCap /></div><strong>{deptStudents.length}</strong><div className="stat-note">within your scope</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Lecturers</span><Users /></div><strong>{deptLecturers.length}</strong><div className="stat-note">assigned {isHod ? `to ${hodDepartment}` : `to ${deanFaculty}`}</div></div>
        <div className="stat-card amber"><div className="stat-top"><span>Pending approvals</span><ClipboardCheck /></div><strong>{awaiting.length}</strong><div className="stat-note">awaiting your decision</div></div>
        <div className="stat-card purple"><div className="stat-top"><span>Below fee threshold</span><AlertCircle /></div><strong>{belowThreshold.length}</strong><div className="stat-note">under {FEE_THRESHOLD_PERCENT}% paid</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Gender balance</span><Users /></div><strong>{femalePct}% F</strong><div className="stat-note">{gender.female} female · {gender.male} male</div></div>
      </div>

      <div className="content-grid bottom-grid">
        <section className="panel approvals">
          <div className="panel-heading">
            <div><h3>Applications awaiting your decision</h3><p className="muted">Sequential workflow: Applicant → {isHod ? 'your review' : 'HOD review'} → Dean → VC.</p></div>
            <Badge tone="amber">{awaiting.length}</Badge>
          </div>
          <div className="activity-feed">
            {awaiting.length === 0 && <p className="muted" style={{ padding: '0 20px 16px' }}>Nothing is waiting on you right now — nice.</p>}
            {awaiting.slice(0, 5).map((app) => (
              <div className="approval-row" key={app.no}>
                <div className="avatar applicant">{initials(app.name)}</div>
                <div><strong>{app.name} · {app.no}</strong><span>{app.program} · {app.intake} intake {app.year}</span></div>
                <button className="view-button" onClick={onReview}>Review</button>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading"><div><h3>{isHod ? 'Department' : 'Faculty'} shortcuts</h3><p className="muted">Jump into common tasks</p></div><Badge tone="neutral">{userName}</Badge></div>
          <div className="shortcut-list">
            <button onClick={onStudents}><Users /> Browse {deptStudents.length} students in scope</button>
            <button onClick={onReview}><ClipboardCheck /> Open the applications in review ({deptApps.length})</button>
            <button onClick={onRegistrations}><GraduationCap /> Open the registration report</button>
          </div>
        </section>
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Students tab                                                         */
/* ------------------------------------------------------------------ */

function StudentsTab({ rows }: { rows: Student[] }) {
  const [viewing, setViewing] = useState<string | null>(null)
  return (
    <section className="panel table-panel full-panel">
      <div className="panel-heading"><div><h3>Students in your scope</h3><p className="muted">Search and filter to find a student; open a profile for admission, registration and fee details.</p></div><Badge tone="neutral">{rows.length} students</Badge></div>
      <RecordTable
        rows={rows}
        keyOf={(s: Student) => s.admission}
        searchPlaceholder="Search by name, admission no. or program…"
        searchOf={(s: Student) => `${s.name} ${s.admission} ${s.program}`}
        exportName="department-students"
        filters={[
          { ariaLabel: 'Filter by program', options: ['All programs', ...new Set(deptProgramNames(rows))], predicate: (s: Student, v) => v.startsWith('All') || s.program === v },
          { ariaLabel: 'Filter by academic year', options: ['All years', '2026/27', '2025/26'], predicate: (s: Student, v) => v.startsWith('All') || s.year === v },
          { ariaLabel: 'Filter by semester', options: ['All semesters', 'Sem 1', 'Sem 2'], predicate: (s: Student, v) => v.startsWith('All') || v === `Sem ${s.semester}` },
          { ariaLabel: 'Filter by gender', options: ['All genders', 'Female', 'Male'], predicate: (s: Student, v) => v.startsWith('All') || s.gender === v },
          { ariaLabel: 'Filter by admission status', options: ['All statuses', 'Active', 'Deferred', 'Completed'], predicate: (s: Student, v) => v.startsWith('All') || s.admissionStatus === v },
        ]}
        columns={[
          { label: 'Admission no.', text: (s: Student) => s.admission, render: (s: Student) => <strong>{s.admission}</strong> },
          {
            label: 'Student', text: (s: Student) => s.name, render: (s: Student) => (
              <div className="person-cell">
                <div className="avatar applicant">{initials(s.name)}</div>
                <div><strong>{s.name}</strong><span>{s.email}</span></div>
              </div>
            ),
          },
          { label: 'Gender', text: (s: Student) => s.gender, render: (s: Student) => s.gender },
          { label: 'Program', text: (s: Student) => s.program, render: (s: Student) => s.program },
          { label: 'Stage', text: (s: Student) => `Year ${s.yearOfStudy} · Sem ${s.semester} (${s.year})`, render: (s: Student) => <span>Year {s.yearOfStudy} · Sem {s.semester}<span className="cell-sub">{s.year}</span></span> },
          { label: 'Registration', text: (s: Student) => s.registration, render: (s: Student) => <Badge tone={s.registration === 'Registered' ? 'green' : s.registration === 'Pending' ? 'amber' : 'neutral'}>{s.registration}</Badge> },
          { label: 'Actions', text: () => 'View', render: (s: Student) => <button className="view-button" onClick={() => setViewing(s.admission)}>View profile</button> },
        ]}
      />
      {viewing && <StudentProfileModal admission={viewing} onClose={() => setViewing(null)} />}
    </section>
  )
}

function deptProgramNames(rows: Student[]): string[] {
  return [...new Set(rows.map((s) => s.program))]
}
/* ------------------------------------------------------------------ */
/* Lecturers tab                                                        */
/* ------------------------------------------------------------------ */

function LecturersTab({ rows }: { rows: typeof lecturers }) {
  const [viewing, setViewing] = useState<string | null>(null)
  return (
    <section className="panel table-panel full-panel">
      <div className="panel-heading"><div><h3>Lecturers in your scope</h3><p className="muted">Assigned teaching staff and their load.</p></div><Badge tone="neutral">{rows.length} lecturers</Badge></div>
      <RecordTable
        rows={rows}
        keyOf={(l) => l.staffNo}
        searchPlaceholder="Search by name, staff no. or designation…"
        searchOf={(l) => `${l.name} ${l.staffNo} ${l.designation}`}
        exportName="department-lecturers"
        filters={[
          { ariaLabel: 'Filter by designation', options: ['All designations', 'Professor', 'Associate Professor', 'Senior Lecturer', 'Lecturer', 'Assistant Lecturer'], predicate: (l, v) => v.startsWith('All') || l.designation === v },
          { ariaLabel: 'Filter by status', options: ['All statuses', 'Active', 'Inactive'], predicate: (l, v) => v.startsWith('All') || l.status === v },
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
          { label: 'Teaching load', text: (l) => `${l.unitsAssigned} units`, render: (l) => <span>{l.unitsAssigned} units<span className="cell-sub">{l.studentsTaught} students</span></span> },
          { label: 'Status', text: (l) => l.status, render: (l) => <Badge tone={l.status === 'Active' ? 'green' : 'neutral'}>{l.status}</Badge> },
          { label: 'Actions', text: () => 'View', render: (l) => <button className="view-button" onClick={() => setViewing(l.staffNo)}>View profile</button> },
        ]}
      />
      {viewing && <LecturerProfileModal staffNo={viewing} onClose={() => setViewing(null)} />}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Applications tab (approval queue + progress)                          */
/* ------------------------------------------------------------------ */

function ApplicationsTab({ rows, isHod, userName }: { rows: WorkflowApplication[]; isHod: boolean; userName: string }) {
  const [apps, setApps] = useState<WorkflowApplication[]>(() => rows.map((a) => ({ ...a, history: [...a.history] })))
  const [open, setOpen] = useState<string | null>(null)
  const [banner, setBanner] = useState<string | null>(null)
  const { query, setQuery, statusFilter, setStatusFilter, filtered } = useAppFilter(apps)

  const stage = isHod ? 'Pending HOD Approval' : 'Pending Dean Approval'
  const awaiting = apps.filter((a) => a.status === stage)
  const nextStage = apps.filter((a) => a.status === (isHod ? 'Pending Dean Approval' : 'Pending VC Signature'))
  const decided = apps.filter((a) => a.status === 'Rejected' || a.status === 'Returned for Correction')

  // This tab still renders the demo rows from `lib/mock-data` (the API-backed queues
  // live in the HOD Review / Dean Approval screens), so it keeps its state local.
  // The signature follows ReviewDetailModal, which no longer offers "Return" —
  // AL has no return-for-correction operation.
  const act = async (app: WorkflowApplication, action: 'Approved' | 'Rejected', comment?: string) => {
    setApps((list) => list.map((a) => (
      a.no === app.no
        ? {
            ...a,
            status: (action === 'Approved' ? (isHod ? 'Pending Dean Approval' : 'Admitted') : 'Rejected') as WorkflowStatus,
            history: [...a.history, { stage: isHod ? 'HOD' : 'Dean', action, reviewer: userName, date: 'Just now', comment }],
          }
        : a
    )))
    setOpen(null)
    setBanner(
      action === 'Rejected' ? `${app.name}'s application was rejected and the decision is recorded.`
      : isHod ? `${app.name}'s application was approved and sent to the Dean for final approval.`
      : `${app.name}'s application received final approval.`,
    )
    window.setTimeout(() => setBanner(null), 4500)
  }

  const active = apps.find((a) => a.no === open) ?? null

  return (
    <>
      {banner && <div className="success-banner inline-banner"><Check /> {banner}</div>}
      <div className="stat-grid stat-grid-4">
        <div className="stat-card amber"><div className="stat-top"><span>{isHod ? 'Awaiting HOD review' : 'Awaiting Dean approval'}</span><ClipboardCheck /></div><strong>{awaiting.length}</strong><div className="stat-note">decision required</div></div>
        <div className="stat-card purple"><div className="stat-top"><span>At next stage</span><PenLine /></div><strong>{nextStage.length}</strong><div className="stat-note">with the next reviewer</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Approved / Admitted</span><CheckCircle2 /></div><strong>{apps.filter((a) => a.status === 'Approved' || a.status === 'Admitted' || a.status === 'Pending VC Signature').length}</strong><div className="stat-note">workflow passed</div></div>
        <div className="stat-card red"><div className="stat-top"><span>Rejected / Returned</span><XCircle /></div><strong>{decided.length}</strong><div className="stat-note">need attention</div></div>
      </div>
      <section className="panel table-panel full-panel">
        <div className="panel-heading"><div><h3>Applications in your scope</h3><p className="muted">Track approval progress; open an application to approve, reject or return with a comment.</p></div><Badge tone={workflowStatusTone(stage)}>{stage}</Badge></div>
        <Toolbar placeholder="Search by name, application no. or program…" query={query} setQuery={setQuery} statusFilter={statusFilter} setStatusFilter={setStatusFilter} />
        <ApplicationTable rows={filtered} onOpen={(a) => setOpen(a.no)} emptyLabel="No applications match your search or filters." />
      </section>
      {active && <ReviewDetailModal app={active} stage={isHod ? 'HOD' : 'Dean'} onClose={() => setOpen(null)} onAct={act} />}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Programs & units / registrations tables (read-only)                   */
/* ------------------------------------------------------------------ */

function ProgramsTable({ rows }: { rows: typeof programs }) {
  return (
    <RecordTable
      rows={rows}
      keyOf={(p) => p.code}
      searchPlaceholder="Search programs…"
      searchOf={(p) => `${p.name} ${p.code}`}
      exportName="department-programs"
      columns={[
        { label: 'Code', text: (p) => p.code, render: (p) => <strong>{p.code}</strong> },
        { label: 'Program', text: (p) => p.name, render: (p) => p.name },
        { label: 'Enrolment', text: (p) => `${p.enrolled}/${p.capacity}`, render: (p) => <span>{p.enrolled} enrolled<span className="cell-sub">capacity {p.capacity}</span></span> },
        { label: 'Status', text: (p) => p.status, render: (p) => <Badge tone={p.status === 'Active' ? 'green' : 'neutral'}>{p.status}</Badge> },
      ]}
    />
  )
}

function UnitsTable({ rows }: { rows: typeof units }) {
  const paging = useTablePagination(rows.length)
  const visible = paging.slice(rows)
  return (
    <>
      <div className="table-scroll">
        <table>
          <thead><tr><th>Code</th><th>Unit title</th><th>Lecturer</th><th>Stage</th><th>Enrolment</th><th>Status</th></tr></thead>
          <tbody>
            {visible.length === 0 && <tr><td colSpan={6} className="table-empty">No units match the current scope.</td></tr>}
            {visible.map((u) => (
              <tr key={u.code}>
                <td><strong>{u.code}</strong></td>
                <td>{u.title}</td>
                <td>{u.lecturer}</td>
                <td>Year {u.yearOfStudy} · Sem {u.semester}</td>
                <td>{u.enrolled} / {u.capacity}</td>
                <td><Badge tone={u.status === 'Active' ? 'green' : 'neutral'}>{u.status}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination total={rows.length} current={paging.currentPage} totalPages={paging.totalPages} pageSize={paging.pageSize} onPage={paging.setPageNum} onPageSize={paging.setPageSize} unit="units" />
    </>
  )
}

function SemRegTable({ rows }: { rows: typeof semesterRegistrations }) {
  return (
    <RecordTable
      rows={rows}
      keyOf={(r) => r.ref}
      searchPlaceholder="Search by student or program…"
      searchOf={(r) => `${r.name} ${r.admission} ${r.program} ${r.status}`}
      exportName="department-semester-registrations"
      filters={[
        { ariaLabel: 'Filter by status', options: ['All statuses', 'Approved', 'Pending', 'Rejected', 'Deferred'], predicate: (r, v) => v.startsWith('All') || r.status === v },
      ]}
      columns={[
        { label: 'Ref', text: (r) => r.ref, render: (r) => <strong>{r.ref}</strong> },
        { label: 'Student', text: (r) => r.name, render: (r) => <strong>{r.name}</strong> },
        { label: 'Program', text: (r) => r.program, render: (r) => r.program },
        { label: 'Semester', text: (r) => `Sem ${r.semester} · ${r.academicYear}`, render: (r) => <span>Sem {r.semester} · {r.academicYear}<span className="cell-sub">{r.units} units</span></span> },
        { label: 'Status', text: (r) => r.status, render: (r) => <Badge tone={r.status === 'Approved' ? 'green' : r.status === 'Pending' ? 'amber' : r.status === 'Deferred' ? 'blue' : 'red'}>{r.status}</Badge> },
      ]}
    />
  )
}

function UnitRegTable({ rows }: { rows: typeof unitRegistrations }) {
  return (
    <RecordTable
      rows={rows}
      keyOf={(r) => r.ref}
      searchPlaceholder="Search by student or unit code…"
      searchOf={(r) => `${r.name} ${r.unit} ${r.unitTitle} ${r.status}`}
      exportName="department-unit-registrations"
      filters={[
        { ariaLabel: 'Filter by status', options: ['All statuses', 'Approved', 'Pending', 'Rejected'], predicate: (r, v) => v.startsWith('All') || r.status === v },
      ]}
      columns={[
        { label: 'Ref', text: (r) => r.ref, render: (r) => <strong>{r.ref}</strong> },
        { label: 'Student', text: (r) => r.name, render: (r) => <strong>{r.name}</strong> },
        { label: 'Unit', text: (r) => r.unit, render: (r) => <span>{r.unit}<span className="cell-sub">{r.unitTitle}</span></span> },
        { label: 'Semester', text: (r) => r.academicYear, render: (r) => r.academicYear },
        { label: 'Status', text: (r) => r.status, render: (r) => <Badge tone={r.status === 'Approved' ? 'green' : r.status === 'Pending' ? 'amber' : 'red'}>{r.status}</Badge> },
      ]}
    />
  )
}

/* ------------------------------------------------------------------ */
/* Fee eligibility tab (view-only)                                       */
/* ------------------------------------------------------------------ */

function FeeEligibilityTab({ rows }: { rows: FeeBalance[] }) {
  const met = rows.filter((b) => b.thresholdMet).length
  return (
    <>
      <div className="stat-grid stat-grid-4">
        <div className="stat-card green"><div className="stat-top"><span>Met {FEE_THRESHOLD_PERCENT}% threshold</span><CheckCircle2 /></div><strong>{met}</strong><div className="stat-note">eligible to register</div></div>
        <div className="stat-card red"><div className="stat-top"><span>Below threshold</span><AlertCircle /></div><strong>{rows.length - met}</strong><div className="stat-note">registration on hold</div></div>
      </div>
      <section className="panel table-panel full-panel">
        <div className="panel-heading"><div><h3>Fee eligibility (view-only)</h3><p className="muted">Students must pay at least {FEE_THRESHOLD_PERCENT}% of the semester fee. Record financial transactions is restricted to the Finance Office.</p></div><Badge tone="neutral">{rows.length} students</Badge></div>
        <RecordTable
          rows={rows}
          keyOf={(b) => b.admission}
          searchPlaceholder="Search by student or program…"
          searchOf={(b) => `${b.name} ${b.admission} ${b.program}`}
          exportName="fee-eligibility"
          filters={[
            { ariaLabel: 'Filter by threshold', options: ['All students', 'Met', 'Below threshold'], predicate: (b: FeeBalance, v) => v.startsWith('All') || (v === 'Met' ? b.thresholdMet : !b.thresholdMet) },
          ]}
          columns={[
            { label: 'Student', text: (b: FeeBalance) => b.name, render: (b: FeeBalance) => <strong>{b.name}</strong> },
            { label: 'Admission no.', text: (b: FeeBalance) => b.admission, render: (b: FeeBalance) => b.admission },
            { label: 'Program', text: (b: FeeBalance) => b.program, render: (b: FeeBalance) => b.program },
            { label: 'Invoiced', text: (b: FeeBalance) => `KES ${money(b.invoiced)}`, render: (b: FeeBalance) => <strong>KES {money(b.invoiced)}</strong> },
            { label: 'Paid', text: (b: FeeBalance) => `KES ${money(b.paid)}`, render: (b: FeeBalance) => <span>KES {money(b.paid)}<span className="cell-sub">{b.percentPaid}%</span></span> },
            { label: 'Balance', text: (b: FeeBalance) => `KES ${money(b.balance)}`, render: (b: FeeBalance) => <strong>KES {money(b.balance)}</strong> },
            { label: 'Eligibility', text: (b: FeeBalance) => (b.thresholdMet ? 'Eligible' : 'On hold'), render: (b: FeeBalance) => b.thresholdMet ? <Badge tone="green">Met · {b.percentPaid}%</Badge> : <Badge tone="amber">Below · {b.percentPaid}%</Badge> },
          ]}
        />
      </section>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Reports tab                                                          */
/* ------------------------------------------------------------------ */

function ReportsTab({ isHod, deptApps, deptStudents, deptSemReg, setPage }: {
  isHod: boolean
  deptApps: WorkflowApplication[]
  deptStudents: Student[]
  deptSemReg: typeof semesterRegistrations
  setPage: PageSetter
}) {
  const female = deptStudents.filter((s) => s.gender === 'Female').length
  const male = deptStudents.filter((s) => s.gender === 'Male').length
  const approved = deptSemReg.filter((r) => r.status === 'Approved').length
  const pending = deptSemReg.filter((r) => r.status === 'Pending').length
  const stillOpen = deptApps.filter((a) => a.status.startsWith('Pending')).length

  return (
    <>
      <div className="content-grid bottom-grid">
        <section className="panel">
          <div className="panel-heading"><div><h3>Admissions summary</h3><p className="muted">{isHod ? hodDepartment : deanFaculty}</p></div><FileText /></div>
          <div className="status-summary">
            <div><Badge tone="amber">Pending</Badge><strong>{stillOpen}</strong><span>not yet fully approved</span></div>
            <div><Badge tone="green">Passed workflow</Badge><strong>{deptApps.filter((a) => ['Approved', 'Admitted', 'Pending VC Signature', 'Signed'].includes(a.status)).length}</strong><span>approved / admitted</span></div>
            <div><Badge tone="red">Rejected</Badge><strong>{deptApps.filter((a) => a.status === 'Rejected').length}</strong><span>final decisions</span></div>
            <div><Badge tone="blue">Returned</Badge><strong>{deptApps.filter((a) => a.status === 'Returned for Correction').length}</strong><span>with applicants</span></div>
          </div>
          <div className="panel-footer-link">
            <button className="link-button" onClick={() => setPage('Applications Register')}>Open applications register <span className="arrow">→</span></button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading"><div><h3>Student registrations</h3><p className="muted">Semester registration health</p></div><GraduationCap /></div>
          <div className="status-summary">
            <div><Badge tone="green">Approved</Badge><strong>{approved}</strong><span>fully registered</span></div>
            <div><Badge tone="amber">Pending</Badge><strong>{pending}</strong><span>awaiting review or fees</span></div>
            <div><Badge tone="neutral">Total</Badge><strong>{deptSemReg.length}</strong><span>records in scope</span></div>
            <div><Badge tone="blue">Deferred</Badge><strong>{deptSemReg.filter((r) => r.status === 'Deferred').length}</strong><span>follow up</span></div>
          </div>
          <div className="panel-footer-link">
            <button className="link-button" onClick={() => setPage('Registration Report')}>Open registration report <span className="arrow">→</span></button>
          </div>
        </section>
      </div>

      <div className="content-grid bottom-grid">
        <section className="panel">
          <div className="panel-heading"><div><h3>Gender distribution</h3><p className="muted">Across {deptStudents.length} students in scope</p></div><Users /></div>
          <div className="status-summary">
            <div><Badge tone="green">Female</Badge><strong>{female}</strong><span>{deptStudents.length ? Math.round((female / deptStudents.length) * 100) : 0}% of scope</span></div>
            <div><Badge tone="green">Male</Badge><strong>{male}</strong><span>{deptStudents.length ? Math.round((male / deptStudents.length) * 100) : 0}% of scope</span></div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading"><div><h3>Pending approvals</h3><p className="muted">Applications that need a decision</p></div><ClipboardCheck /></div>
          <div className="shortcut-list">
            <button onClick={() => setPage(isHod ? 'HOD Review' : 'Dean Approval')}><LayoutDashboard /> Open the {isHod ? 'HOD review' : 'Dean approval'} queue</button>
          </div>
        </section>
      </div>
    </>
  )
}
