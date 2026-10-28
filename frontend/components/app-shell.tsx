'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { changePassword, getSession, onSessionChange, signOut } from '@/lib/auth'
import { Badge, DataTable, StatCard } from '@/components/shared'
import { ApiStatus } from '@/components/api-status'
import { AdminDashboard, FinanceDashboard, LecturerDashboard, RegistrarDashboard, StudentDashboard } from '@/components/dashboards'
import { DeanWorkspace, HodWorkspace, VcWorkspace } from '@/components/approval-workspace'
import { DepartmentWorkspace } from '@/components/department-workspace'
import { UserManagement } from '@/components/user-management'
import {
  AcademicYearsPage,
  AdmissionLettersPage,
  ApplicationsRegisterPage,
  ApprovalStatusPage,
  BalancesPage,
  ChargesPage,
  PaymentsPage,
  ProgramsPage,
  PlaceholderPage,
  RegistrationReportPage,
  SemesterRegistrationsPage,
  SemestersPage,
  StudentsPage,
  LecturersPage,
  UnitsPage,
  UnitRegistrationsPage,
  AdmissionsReportPage,
  FeeReportsPage,
  SystemSettingsPage,
  scopeRows,
} from '@/components/records-pages'
import { applications, programToDepartment } from '@/lib/mock-data'
import { apiErrorMessage } from '@/lib/api/client'
import { api } from '@/lib/api/endpoints'
import { useApi } from '@/lib/api/hooks'
import { roleLabel, roleNav, toRole, type Role } from '@/lib/roles'
import {
  AlertCircle,
  ArrowUp,
  BarChart3,
  Bell,
  BookOpen,
  Building,
  CalendarDays,
  Check,
  ChevronDown,
  CircleDollarSign,
  ClipboardCheck,
  FileCheck2,
  FileSignature,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  UserCircle,
  Users,
  WalletCards,
  X,
} from 'lucide-react'

const navGroups = [
  { label: 'Department', items: [['Department Workspace', Building]] },
  { label: 'Admissions', items: [['Dashboard', LayoutDashboard], ['Applications', FileText], ['Application Approvals', ClipboardCheck], ['Admitted Students', GraduationCap], ['Admission Letters', FileCheck2]] },
  { label: 'Academic Setup', items: [['Programs', BookOpen], ['Program Units', SlidersHorizontal], ['Lecturers', Users], ['Academic Years', CalendarDays], ['Semesters', CalendarDays]] },
  { label: 'Registration', items: [['Semester Registration', ClipboardCheck], ['Unit Registration', BookOpen]] },
  { label: 'Approval Workflow', items: [['HOD Review', ClipboardCheck], ['Dean Approval', Check], ['VC Signatures', FileSignature]] },
  { label: 'Finance', items: [['Student Charges', CircleDollarSign], ['Fee Payments', WalletCards], ['Fee Balances', CircleDollarSign]] },
  { label: 'Reports', items: [['Applications Register', BarChart3], ['Approval Status', BarChart3], ['Admissions Report', BarChart3], ['Registration Report', BarChart3], ['Fee Reports', BarChart3]] },
  { label: 'Administration', items: [['User Management', Users], ['System Settings', Settings]] },
] as const

const initials = (name: string) => name.split(' ').map((part) => part[0]).join('').toUpperCase().slice(0, 2)

function Sidebar({ page, setPage, open, setOpen, onLogout, role, userName }: { page: string; setPage: (value: string) => void; open: boolean; setOpen: (value: boolean) => void; onLogout: () => void; role: Role; userName: string }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const allowed = roleNav[role]
  const groups = navGroups
    .map((group) => ({ label: group.label, items: group.items.filter(([label]) => !allowed || (allowed as readonly string[]).includes(label as string)) }))
    .filter((group) => group.items.length > 0)
  return <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
    <div className="brand"><div className="brand-mark"><GraduationCap /></div><div><strong>Chuka University</strong><span>Student Admissions & Registration</span></div><button className="mobile-close" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button></div>
    <div className="sidebar-scroll">
      {groups.map((group) => <div className="nav-group" key={group.label}><div className="nav-label">{group.label}</div>{group.items.map(([label, Icon]) => <button key={label} onClick={() => { setPage(label); setOpen(false) }} className={`nav-item ${page === label ? 'active' : ''}`}><Icon /><span>{label}</span></button>)}</div>)}
    </div>
    <div className="sidebar-footer-wrap">
      <button className="sidebar-footer" onClick={() => setMenuOpen((value) => !value)} aria-expanded={menuOpen} aria-label="Open user menu"><div className="avatar">{initials(userName)}</div><div><strong>{userName}</strong><span>{roleLabel(role)}</span></div><ChevronDown className={`more ${menuOpen ? 'rotated' : ''}`} /></button>
      {menuOpen && <>

        <button className="user-menu-backdrop" aria-label="Close user menu" onClick={() => setMenuOpen(false)} />
        <div className="user-menu" role="menu">
          <div className="user-menu-head"><div className="avatar">{initials(userName)}</div><div><strong>{userName}</strong><span>Signed-in session</span></div></div>
          <div className="user-menu-divider" />
          <button onClick={() => { setMenuOpen(false); setPage('Profile'); setOpen(false) }}><UserCircle /> My profile</button>
          <button className="user-menu-logout" onClick={() => { setMenuOpen(false); onLogout() }}><LogOut /> Sign out</button>
        </div>
      </>}
    </div>
  </aside>
}

function Header({ page, onMenu, onLogout, role, userName }: { page: string; onMenu: () => void; onLogout: () => void; role: Role; userName: string }) {
  return <header className="topbar"><button className="menu-button" onClick={onMenu} aria-label="Open navigation"><Menu /></button><div><div className="breadcrumb">Chuka University <span>/</span> {page}</div><h1>{page}</h1></div><div className="header-actions"><button className="icon-button" aria-label="Notifications"><Bell /><i /></button><button className="icon-button logout-button" onClick={onLogout} title="Sign out" aria-label="Sign out"><LogOut /></button><div className="header-user"><div className="avatar small">{initials(userName)}</div><div><strong>{userName}</strong><span>{roleLabel(role)}</span></div><ChevronDown /></div></div></header>
}

function Dashboard({ setPage, role }: { setPage: (value: string) => void; role: Role }) {
  // Dean / HOD have a scoped department workspace instead of the admissions overview.
  if (role === 'Head of Department' || role === 'Dean') return <DepartmentWorkspace role={role} userName="" setPage={setPage} />
  return <AdmissionsOverview setPage={setPage} />
}

/**
 * Admissions overview, driven by `GET /api/v1/dashboard/summary`.
 *
 * The counts are real: they are the lengths of the application and student records
 * Business Central returned. When a read hits BC's page cap the card says "at least",
 * because presenting a lower bound as a total is exactly how a dashboard starts
 * lying. The "Below Fee Threshold" card this screen used to show is gone: the
 * qualifying percentage is computed inside AL codeunit 50148 and is not exposed, so
 * there was no way to produce that number honestly.
 */
function AdmissionsOverview({ setPage }: { setPage: (value: string) => void }) {
  const { status, error, data, reload } = useApi(() => api.dashboard.summary(), [])

  const applicationCounts = data?.applications
  const students = data?.students
  const count = (value?: number) => (typeof value === 'number' ? value.toLocaleString('en-US') : '—')
  // Percentages are derived from the same Business Central counts; no rate is invented.
  const statusTotal = applicationCounts ? Object.values(applicationCounts.byStatus).reduce((a, b) => a + b, 0) : 0
  const percentOf = (value?: number) => (statusTotal > 0 && typeof value === 'number' ? `${Math.round((value / statusTotal) * 100)}%` : '—')

  return <>

    <div className="page-heading"><div><p className="eyebrow">Admissions</p><h2>Admissions overview</h2><p className="muted">Here&apos;s what&apos;s happening across admissions today.</p></div><button className="button primary" onClick={() => setPage('New Application')}><Plus /> New application</button></div>
    {status === 'error' && <div className="form-error-banner" role="alert">{apiErrorMessage(error)} <button className="link-button" onClick={reload}>Retry</button></div>}
    <div className="stat-grid"><StatCard label="Total Applications" value={count(applicationCounts?.total)} note={applicationCounts?.truncated ? 'at least — Business Central page cap reached' : 'in Business Central'} icon={FileText} tone="green" showTrend={false} /><StatCard label="Awaiting Review" value={count(applicationCounts?.awaitingReview)} note="submitted or with the Dean" icon={ClipboardCheck} tone="amber" showTrend={false} /><StatCard label="Approved Applications" value={count(applicationCounts?.byStatus.approved)} note="final approval recorded" icon={Check} tone="green" showTrend={false} /><StatCard label="Admitted Students" value={count(students?.total)} note={students?.truncated ? 'at least — Business Central page cap reached' : 'student records created'} icon={GraduationCap} tone="purple" showTrend={false} /></div>
    <div className="content-grid"><section className="panel chart-panel"><div className="panel-heading"><div><h3>Applications overview</h3><p className="muted">Application volume by month</p></div><button className="select-button">This year <ChevronDown /></button></div><div className="table-empty">A monthly application trend is not available: Business Central reports current counts, not a time series.</div><div className="legend"><span><i className="dot green" />Applications</span><span><i className="dot gold" />Approved</span></div></section><section className="panel"><div className="panel-heading"><div><h3>Application status</h3><p className="muted">Current academic year</p></div><button className="more-button"><MoreHorizontal /></button></div><div className="donut-wrap"><div className="donut"><div><strong>{count(applicationCounts?.total)}</strong><span>Total</span></div></div><div className="donut-legend"><span><i className="dot green" />Approved <b>{percentOf(applicationCounts?.byStatus.approved)}</b></span><span><i className="dot gold" />Pending <b>{percentOf(applicationCounts?.byStatus.submitted)}</b></span><span><i className="dot green" />Under review <b>{percentOf(applicationCounts?.byStatus.hodApproved)}</b></span><span><i className="dot gray" />Rejected <b>{percentOf(applicationCounts?.byStatus.rejected)}</b></span></div></div></section></div>
    <div className="content-grid bottom-grid"><section className="panel table-panel"><div className="panel-heading"><div><h3>Recent applications</h3><p className="muted">Latest submissions requiring attention</p></div><button className="link-button" onClick={() => setPage('Applications')}>View all <ArrowUp /></button></div><DataTable rows={applications.slice(0, 4)} type="applications" onView={() => setPage('Application Details')} /></section><section className="panel approvals"><div className="panel-heading"><div><h3>Pending approvals</h3><p className="muted">Your action is required</p></div><Badge tone="amber">{count(applicationCounts?.awaitingReview)} pending</Badge></div>{applications.filter((a) => a.status !== 'Approved').slice(0, 3).map((a) => <div className="approval-row" key={a.no}><div className="avatar applicant">{a.name.split(' ').map((n) => n[0]).join('')}</div><div><strong>{a.name}</strong><span>{a.program}</span></div><button className="view-button" onClick={() => setPage('Application Details')}>Review</button></div>)}</section></div>

  </>
}

function Applications({ setPage, role }: { setPage: (value: string) => void; role: Role }) {
  const [query, setQuery] = useState(''); const [filter, setFilter] = useState('All applications')
  const scoped = useMemo(() => scopeRows(applications.map((a) => ({ ...a, department: programToDepartment(a.program) })), role, true), [role])
  const filtered = useMemo(() => scoped.filter((a) => (a.name + a.no + a.program).toLowerCase().includes(query.toLowerCase()) && (filter === 'All applications' || a.status === filter)), [scoped, query, filter])
  const scopeHint = filtered.length < applications.length ? ' · scoped to your department or faculty' : ''
  return <><div className="page-heading"><div><p className="eyebrow">Admissions</p><h2>Applications</h2><p className="muted">Manage and review student applications for 2026/27.</p></div><button className="button primary" onClick={() => setPage('New Application')}><Plus /> New application</button></div><section className="panel table-panel full-panel"><div className="toolbar"><div className="search"><Search /><input placeholder="Search by name, application no. or program" value={query} onChange={(e) => setQuery(e.target.value)} /></div><select value={filter} onChange={(e) => setFilter(e.target.value)}><option>All applications</option><option>Pending</option><option>Approved</option><option>Under Review</option><option>Rejected</option></select><button className="button outline" onClick={() => setPage('Application Approvals')}><ClipboardCheck /> Approval status</button></div><div className="table-summary"><strong>{filtered.length} applications</strong><span>{scopeHint || 'Search, filters and paging are preserved while you navigate'}</span></div><DataTable rows={filtered} type="applications" onView={() => setPage('Application Details')} /></section></>
}

function NewApplication({ setPage }: { setPage: (value: string) => void }) { const [submitted, setSubmitted] = useState(false); return <><div className="page-heading"><div><p className="eyebrow">Admissions / Applications</p><h2>New application</h2><p className="muted">Create a new student admission application.</p></div><button className="button outline" onClick={() => setPage('Applications')}>Cancel</button></div><div className="form-layout"><div className="form-main">{submitted && <div className="success-banner"><Check /> Application saved as draft. You can continue editing or submit it for review.</div>}<section className="panel form-panel"><div className="form-section"><h3>Personal information</h3><p className="muted">Enter the applicant&apos;s legal details as they appear on official documents.</p><div className="form-grid three"><label>First name *<input placeholder="Enter first name" /></label><label>Middle name<input placeholder="Enter middle name" /></label><label>Last name *<input placeholder="Enter last name" /></label><label>Date of birth *<input type="date" /></label><label>Gender *<select><option>Select gender</option><option>Female</option><option>Male</option></select></label><label>Nationality *<select><option>Kenyan</option><option>Ugandan</option><option>Tanzanian</option></select></label><label>National ID / Passport *<input placeholder="Enter ID number" /></label></div></div><div className="form-section"><h3>Contact information</h3><div className="form-grid two"><label>Email address *<input type="email" placeholder="applicant@example.com" /></label><label>Phone number *<input placeholder="+254 700 000 000" /></label><label className="wide">Physical address<textarea placeholder="Enter residential address" rows={3} /></label></div></div><div className="form-section"><h3>Program selection</h3><div className="form-grid two"><label>Program *<select><option>Select a program</option><option>BSc. Computer Science</option><option>BCom. Finance</option><option>BSc. Agriculture</option><option>BSc. Nursing</option><option>LLB. Law</option></select></label><label>Intake *<select><option>September 2026</option><option>January 2027</option></select></label><label>Academic year *<select><option>2026/27</option></select></label></div></div><div className="form-section"><h3>Supporting documents</h3><p className="muted">Upload clear PDF or image copies. Maximum file size is 5MB per document.</p><div className="upload-box"><FileText /><strong>Drop files here or <span>browse</span></strong><small>National ID, academic certificates and passport photo</small></div></div><div className="form-actions"><button className="button outline" onClick={() => setSubmitted(true)}>Save as draft</button><button className="button primary" onClick={() => { setSubmitted(true); setPage('Application Details') }}>Submit application <ArrowUp /></button></div></section></div><aside className="form-aside"><div className="panel progress-panel"><h3>Application progress</h3>{['Personal information', 'Contact information', 'Program selection', 'Supporting documents', 'Review & submit'].map((item, i) => <div className={`progress-item ${i === 0 ? 'current' : ''}`} key={item}><span>{i < 1 ? <Check /> : i + 1}</span>{item}</div>)}</div><div className="panel info-panel"><AlertCircle /><div><strong>Required information</strong><p>Fields marked with an asterisk (*) are required before submission.</p></div></div></aside></div></> }

function ApplicationDetails({ setPage }: { setPage: (value: string) => void }) { const [status, setStatus] = useState('Pending'); return <><div className="page-heading"><div><button className="back-button" onClick={() => setPage('Applications')}>← Back to applications</button><h2>Application details</h2><p className="muted">APP-2026-00417 · Submitted 18 Aug 2026</p></div><div className="heading-actions"><button className="button outline">Print</button><button className="button primary" onClick={() => setStatus('Approved')}><Check /> Approve application</button></div></div><section className="panel applicant-header"><div className="avatar large">DO</div><div><h3>Daniel Otieno</h3><p className="muted">BCom. Finance · September 2026 intake</p><div className="header-badges"><Badge tone={status === 'Approved' ? 'green' : 'amber'}>{status}</Badge><Badge tone="green">Application fee paid</Badge></div></div><button className="more-button"><MoreHorizontal /></button></section><div className="detail-grid"><section className="panel"><div className="panel-heading"><h3>Approval workflow</h3><Badge tone={status === 'Approved' ? 'green' : 'amber'}>{status}</Badge></div><div className="timeline">{[['Applicant submission', '18 Aug 2026, 10:42 AM', 'Application submitted successfully'], ['HOD review', 'Pending', 'Awaiting review by Head of Department'], ['Dean review', 'Pending', 'Will be available after HOD approval'], ['Final decision', status === 'Approved' ? 'Approved just now' : 'Pending', status === 'Approved' ? 'Application approved for admission' : 'Final admission decision']].map(([title, time, desc], i) => <div className={`timeline-item ${i === 0 || (i === 3 && status === 'Approved') ? 'done' : ''}`} key={title}><span>{i === 0 || (i === 3 && status === 'Approved') ? <Check /> : i + 1}</span><div><strong>{title}</strong><small>{time}</small><p>{desc}</p></div></div>)}</div>{status !== 'Approved' && <div className="workflow-actions"><button className="button outline" onClick={() => setStatus('Returned')}>Return for correction</button><button className="button danger" onClick={() => setStatus('Rejected')}>Reject</button></div>}</section><section className="panel"><div className="panel-heading"><h3>Applicant information</h3><button className="link-button">Edit</button></div><div className="detail-list"><div><span>Full name</span><strong>Daniel Otieno</strong></div><div><span>Gender</span><strong>Male</strong></div><div><span>Date of birth</span><strong>14 February 2005</strong></div><div><span>Nationality</span><strong>Kenyan</strong></div><div><span>Email address</span><strong>daniel.otieno@email.com</strong></div><div><span>Phone number</span><strong>+254 712 345 678</strong></div></div></section></div></> }

function Profile({ name, email, role }: { name: string; email: string; role: Role }) {
  // Displayed from the signed-in session, which came from the token Business Central
  // issued the account. Nothing here is typed in as a sample person.
  const [changing, setChanging] = useState(false)

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administration</p>
          <h2>My profile</h2>
          <p className="muted">Manage your account and access details.</p>
        </div>
      </div>
      <div className="profile-grid">
        <section className="panel profile-card">
          <div className="profile-identity">
            <div className="avatar profile-avatar">{initials(name)}</div>
            <div>
              <h3>{name}</h3>
              <p className="muted">{role}</p>
              <Badge tone="green">Portal account</Badge>
            </div>
          </div>
          <div className="profile-fields">
            <label>Full name<input defaultValue={name} disabled /></label>
            <label>Email address<input type="email" defaultValue={email} disabled /></label>
            <label>Role<input defaultValue={role} disabled /></label>
            <label>Account source<input defaultValue="Business Central · CHU Portal Users" disabled /></label>
          </div>
        </section>
        <section className="panel profile-card">
          <div className="panel-heading">
            <div>
              <h3>Access &amp; security</h3>
              <p className="muted">Your account is managed in Business Central.</p>
            </div>
            <UserCircle />
          </div>
          <div className="security-list">
            <div><span>Role</span><strong>{role}</strong></div>
            <div><span>Password</span><strong>Stored as a scrypt hash in Business Central</strong></div>
          </div>
          <button className="button outline" onClick={() => setChanging(true)}>Change password</button>
        </section>
      </div>
      {changing && <ChangePasswordModal onClose={() => setChanging(false)} />}
    </>
  )
}

/**
 * Authenticated password change.
 *
 * The API verifies the current password, stores the new scrypt hash in Business
 * Central and ends every other session for the account; the API client then keeps
 * the freshly issued token so the user is not signed out by their own change.
 */
function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [saving, setSaving] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (newPassword.length < 12) return setError('The new password must be at least 12 characters.')
    if (newPassword !== confirm) return setError('The two passwords do not match.')

    setSaving(true)
    try {
      await changePassword(currentPassword, newPassword)
      setDone(true)
      setCurrentPassword('')
      setNewPassword('')
      setConfirm('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The password could not be changed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close"><X /></button>
        <h2>Change password</h2>
        {done ? (
          <div className="form-success-banner" role="status">
            <Check /> Password changed. Every other signed-in session for this account has ended.
          </div>
        ) : (
          <form className="auth-form" onSubmit={submit} noValidate>
            {error && <div className="form-error-banner" role="alert">{error}</div>}
            <label className="field">
              <span className="field-label">Current password</span>
              <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
            </label>
            <label className="field">
              <span className="field-label">New password</span>
              <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 12 characters" autoComplete="new-password" />
            </label>
            <label className="field">
              <span className="field-label">Confirm new password</span>
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
            </label>
            <button type="submit" className="button primary" disabled={saving}>
              {saving ? 'Saving…' : 'Change password'}
            </button>
          </form>
        )}
        <div className="status-actions">
          <button className="button outline" onClick={onClose}>{done ? 'Close' : 'Cancel'}</button>
        </div>
      </div>
    </div>
  )
}

function renderRoleDashboard(role: Role, setPage: (v: string) => void, userName: string) {
  switch (role) {
    case 'System Administrator': return <AdminDashboard setPage={setPage} />
    case 'Admissions Officer': return <Dashboard setPage={setPage} role={role} />
    case 'Registrar': return <RegistrarDashboard setPage={setPage} />
    case 'Finance Officer': return <FinanceDashboard setPage={setPage} />
    case 'Lecturer': return <LecturerDashboard setPage={setPage} />
    case 'Vice-Chancellor': return <VcWorkspace setPage={setPage} userName={userName} />
    case 'Head of Department': return <DepartmentWorkspace role={role} userName={userName} setPage={setPage} />
    case 'Dean': return <DepartmentWorkspace role={role} userName={userName} setPage={setPage} />
    default: return <StudentDashboard name={userName} setPage={setPage} />
  }
}

export default function AppShell() {
  const router = useRouter()
  const [page, setPage] = useState('Dashboard')
  const [open, setOpen] = useState(false)
  const [authState, setAuthState] = useState<'checking' | 'in'>('checking')
  const [userName, setUserName] = useState('')
  const [userEmail, setUserEmail] = useState('')
  const [role, setRole] = useState<Role>('System Administrator')

  // Protected workspace: kick unauthenticated visitors to the sign-in page.
  //
  // The page they were on travels in `?next=` so signing in returns them here
  // instead of dumping everyone on the dashboard. This is a UX courtesy only:
  // the pages are static and the API rejects every unauthenticated request on
  // its own, so hiding the shell protects nothing by itself.
  useEffect(() => {
    const check = () => {
      const session = getSession()
      if (!session) {
        const here = `${window.location.pathname}${window.location.search}`
        setAuthState('checking')
        router.replace(here === '/' ? '/login' : `/login?next=${encodeURIComponent(here)}`)
      } else {
        setUserName(session.name)
        setUserEmail(session.email)
        setRole(toRole(session.role))
        setAuthState('in')
      }
    }
    check()
    return onSessionChange(check)
  }, [router])

  const handleLogout = async () => {
    await signOut()
    router.replace('/login')
  }

  if (authState !== 'in') return null

  const content = page === 'Dashboard' ? renderRoleDashboard(role, setPage, userName)
    : page === 'Department Workspace' ? <DepartmentWorkspace role={role} userName={userName} setPage={setPage} />
    : page === 'User Management' ? <UserManagement />
    : page === 'Profile' ? <Profile name={userName} email={userEmail} role={role} />
    : page === 'Applications' ? <Applications setPage={setPage} role={role} />
    : page === 'Application Approvals' ? <ApprovalStatusPage role={role} setPage={setPage} />
    : page === 'New Application' ? <NewApplication setPage={setPage} />
    : page === 'Application Details' ? <ApplicationDetails setPage={setPage} />
    : page === 'HOD Review' ? <HodWorkspace setPage={setPage} userName={userName} />
    : page === 'Dean Approval' ? <DeanWorkspace setPage={setPage} userName={userName} />
    : page === 'VC Signatures' ? <VcWorkspace setPage={setPage} userName={userName} />
    : page === 'Admitted Students' ? <StudentsPage role={role} setPage={setPage} />
    : page === 'Lecturers' ? <LecturersPage role={role} setPage={setPage} />
    : page === 'Programs' ? <ProgramsPage role={role} setPage={setPage} />
    : page === 'Program Units' ? <UnitsPage role={role} setPage={setPage} />
    : page === 'Academic Years' ? <AcademicYearsPage />
    : page === 'Semesters' ? <SemestersPage />
    : page === 'Semester Registration' ? <SemesterRegistrationsPage role={role} setPage={setPage} />
    : page === 'Unit Registration' ? <UnitRegistrationsPage role={role} setPage={setPage} />
    : page === 'Student Charges' ? <ChargesPage role={role} setPage={setPage} />
    : page === 'Fee Payments' ? <PaymentsPage role={role} setPage={setPage} />
    : page === 'Fee Balances' ? <BalancesPage role={role} setPage={setPage} />
    : page === 'Applications Register' ? <ApplicationsRegisterPage role={role} setPage={setPage} />
    : page === 'Approval Status' ? <ApprovalStatusPage role={role} setPage={setPage} />
    : page === 'Admissions Report' ? <AdmissionsReportPage role={role} setPage={setPage} />
    : page === 'Registration Report' ? <RegistrationReportPage role={role} setPage={setPage} />
    : page === 'Fee Reports' ? <FeeReportsPage role={role} setPage={setPage} />
    : page === 'Admission Letters' ? <AdmissionLettersPage role={role} setPage={setPage} />
    : page === 'System Settings' ? <SystemSettingsPage />
    : <PlaceholderPage page={page} setPage={setPage} />

  return <div className="app-shell"><Sidebar page={page} setPage={setPage} open={open} setOpen={setOpen} onLogout={handleLogout} role={role} userName={userName} /><div className="main-shell"><Header page={page} onMenu={() => setOpen(true)} onLogout={handleLogout} role={role} userName={userName} /><main className="main-content">{content}</main><footer className="footer">Chuka University <span>•</span> Student Admissions & Registration System <span>•</span> v1.0.0 <span>•</span> <ApiStatus /></footer></div></div>
}
