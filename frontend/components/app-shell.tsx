'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { changePassword, getSession, onSessionChange, signOut } from '@/lib/auth'
import { AuthBrand, AuthShell } from '@/components/auth-shell'
import { Badge, DataTable, StatCard } from '@/components/shared'
import { ApiStatus } from '@/components/api-status'
import { AdminDashboard, FinanceDashboard, LecturerDashboard, RegistrarDashboard } from '@/components/dashboards'
import {
  StudentPortalApplications,
  StudentPortalDashboard,
  StudentPortalFees,
  StudentPortalRegistration,
} from '@/components/student-portal'
import { DeanWorkspace, HodWorkspace, VcLiveWorkspace, VcWorkspace } from '@/components/approval-workspace'
import { DepartmentWorkspace } from '@/components/department-workspace'
import { UserManagement } from '@/components/user-management'
import { AdmissionFlowPage } from '@/components/admission-flow'
import {
  AcademicYearsPage,
  AdmissionLettersPage,
  ApplicationsPage,
  ApplicationsRegisterPage,
  NewApplicationPage,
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
} from '@/components/records-pages'
import { applications } from '@/lib/mock-data'
import { apiErrorMessage } from '@/lib/api/client'
import { api } from '@/lib/api/endpoints'
import { useApi } from '@/lib/api/hooks'
import { roleLabel, roleNav, toRole, type Role } from '@/lib/roles'
import {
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
  Settings,
  SlidersHorizontal,
  UserCircle,
  Users,
  WalletCards,
  GitBranch,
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
  { label: 'Administration', items: [['User Management', Users], ['Admission Flow', GitBranch], ['System Settings', Settings]] },
] as const

const initials = (name: string) => name.split(' ').map((part) => part[0]).join('').toUpperCase().slice(0, 2)

function Sidebar({ page, setPage, open, setOpen, onLogout, role, userName }: { page: string; setPage: (value: string) => void; open: boolean; setOpen: (value: boolean) => void; onLogout: () => void; role: Role; userName: string }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const allowed = roleNav[role]
  // A student gets the portal's own four screens. The staff navigation below
  // links to staff-only endpoints, which a student session cannot use.
  const groups = role === 'Student'
    ? [{ label: 'Student Portal', items: [['Dashboard', LayoutDashboard], ['My Application', FileText], ['Registration', ClipboardCheck], ['Fees', CircleDollarSign]] as const }]
    : navGroups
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
  return <AdmissionsOverview setPage={setPage} role={role} />
}

function AccessDenied({ message }: { message: string }) {
  return <section className="panel"><div className="form-error-banner" role="alert">{message}</div></section>
}

/**
 * Admissions overview, driven by `GET /api/v1/dashboard/summary`.
 *
 * The counts are real: they are the lengths of the application and student records
 * Business Central returned. When a read hits BC's page cap the card says "at least",
 * because presenting a lower bound as a total is exactly how a dashboard starts
 * lying. The "Below Fee Threshold" card this screen used to show is gone: the
 * qualifying percentage is computed inside AL codeunit 50121 and is not exposed, so
 * there was no way to produce that number honestly.
 */
function AdmissionsOverview({ setPage, role }: { setPage: (value: string) => void; role: Role }) {
  const { status, error, data, reload } = useApi(() => api.dashboard.summary(), [])

  const applicationCounts = data?.applications
  const students = data?.students
  const count = (value?: number) => (typeof value === 'number' ? value.toLocaleString('en-US') : '—')
  // Percentages are derived from the same Business Central counts; no rate is invented.
  const statusTotal = applicationCounts ? Object.values(applicationCounts.byStatus).reduce((a, b) => a + b, 0) : 0
  const percentOf = (value?: number) => (statusTotal > 0 && typeof value === 'number' ? `${Math.round((value / statusTotal) * 100)}%` : '—')

  return <>

    <div className="page-heading"><div><p className="eyebrow">Admissions</p><h2>Admissions overview</h2><p className="muted">Here&apos;s what&apos;s happening across admissions today.</p></div>{(role === 'Admissions Officer' || role === 'System Administrator') && <button className="button primary" onClick={() => setPage('New Application')}><Plus /> New application</button>}</div>
    {status === 'error' && <div className="form-error-banner" role="alert">{apiErrorMessage(error)} <button className="link-button" onClick={reload}>Retry</button></div>}
    <div className="stat-grid"><StatCard label="Total Applications" value={count(applicationCounts?.total)} note={applicationCounts?.truncated ? 'at least — Business Central page cap reached' : 'in Business Central'} icon={FileText} tone="green" showTrend={false} /><StatCard label="Awaiting Review" value={count(applicationCounts?.awaitingReview)} note="submitted or with the Dean" icon={ClipboardCheck} tone="amber" showTrend={false} /><StatCard label="Approved Applications" value={count(applicationCounts?.byStatus.approved)} note="final approval recorded" icon={Check} tone="green" showTrend={false} /><StatCard label="Admitted Students" value={count(students?.total)} note={students?.truncated ? 'at least — Business Central page cap reached' : 'student records created'} icon={GraduationCap} tone="purple" showTrend={false} /></div>
    <div className="content-grid"><section className="panel chart-panel"><div className="panel-heading"><div><h3>Applications overview</h3><p className="muted">Application volume by month</p></div><button className="select-button">This year <ChevronDown /></button></div><div className="table-empty">A monthly application trend is not available: Business Central reports current counts, not a time series.</div><div className="legend"><span><i className="dot green" />Applications</span><span><i className="dot gold" />Approved</span></div></section><section className="panel"><div className="panel-heading"><div><h3>Application status</h3><p className="muted">Current academic year</p></div><button className="more-button"><MoreHorizontal /></button></div><div className="donut-wrap"><div className="donut"><div><strong>{count(applicationCounts?.total)}</strong><span>Total</span></div></div><div className="donut-legend"><span><i className="dot green" />Approved <b>{percentOf(applicationCounts?.byStatus.approved)}</b></span><span><i className="dot gold" />Pending <b>{percentOf(applicationCounts?.byStatus.submitted)}</b></span><span><i className="dot green" />Under review <b>{percentOf(applicationCounts?.byStatus.hodApproved)}</b></span><span><i className="dot gray" />Rejected <b>{percentOf(applicationCounts?.byStatus.rejected)}</b></span></div></div></section></div>
    <div className="content-grid bottom-grid"><section className="panel table-panel"><div className="panel-heading"><div><h3>Recent applications</h3><p className="muted">Latest submissions requiring attention</p></div><button className="link-button" onClick={() => setPage('Applications')}>View all <ArrowUp /></button></div><DataTable rows={applications.slice(0, 4)} type="applications" onView={() => setPage('Applications')} /></section><section className="panel approvals"><div className="panel-heading"><div><h3>Pending approvals</h3><p className="muted">Your action is required</p></div><Badge tone="amber">{count(applicationCounts?.awaitingReview)} pending</Badge></div>{applications.filter((a) => a.status !== 'Approved').slice(0, 3).map((a) => <div className="approval-row" key={a.no}><div className="avatar applicant">{a.name.split(' ').map((n) => n[0]).join('')}</div><div><strong>{a.name}</strong><span>{a.program}</span></div><button className="view-button" onClick={() => setPage('Applications')}>Review</button></div>)}</section></div>

  </>
}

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
    case 'Vice-Chancellor': return <VcLiveWorkspace userName={userName} />
    // The HOD dashboard is the live Business Central approval workspace. It
    // deliberately loads the complete application register so the HOD can see
    // every record and the pending-review badge is never based on mock or
    // department-filtered data.
    case 'Head of Department': return <HodWorkspace setPage={setPage} userName={userName} />
    // The Dean dashboard is the live approval workspace: full application
    // details are readable, but the only write action is Dean-stage approval.
    case 'Dean': return <DeanWorkspace setPage={setPage} userName={userName} />
    default: return <StudentPortalDashboard name={userName} setPage={setPage} />
  }
}

/**
 * Blocking first-login screen.
 *
 * A new account signs in with the temporary password its administrator gave it. The API
 * refuses every other endpoint until the password is replaced (`PASSWORD_CHANGE_REQUIRED`),
 * so this is the only screen that can lead anywhere. It is a convenience, not the
 * enforcement — the restriction holds even if this component is bypassed.
 */
function FirstLoginChange({ name, onDone }: { name: string; onDone: () => void }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (newPassword.length < 12) return setError('The new password must be at least 12 characters.')
    if (newPassword !== confirm) return setError('The two passwords do not match.')
    if (newPassword === currentPassword) return setError('Choose a password different from the temporary one.')

    setSaving(true)
    try {
      await changePassword(currentPassword, newPassword)
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The password could not be changed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AuthShell>
      <AuthBrand />
      <h1 className="auth-title">Change your password</h1>
      <p className="auth-subtitle">
        Welcome{name ? `, ${name.split(' ')[0]}` : ''}. Your account was created with a temporary
        password. Choose a new one to continue — it must be at least 12 characters.
      </p>
      <form className="auth-form" onSubmit={submit} noValidate>
        {error && <div className="form-error-banner" role="alert">{error}</div>}
        <label className="field">
          <span className="field-label">Temporary password</span>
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
        <button type="submit" className="button primary auth-submit" disabled={saving}>
          {saving ? 'Saving…' : 'Set new password'}
        </button>
      </form>
      <p className="auth-alt">
        <button type="button" className="auth-link" onClick={() => { void signOut().then(() => { window.location.href = '/login' }) }}>
          Sign out instead
        </button>
      </p>
    </AuthShell>
  )
}

export default function AppShell({ allowStudent = false }: { allowStudent?: boolean }) {
  const router = useRouter()
  const [page, setPage] = useState('Dashboard')
  const [open, setOpen] = useState(false)
  const [authState, setAuthState] = useState<'checking' | 'in'>('checking')
  const [userName, setUserName] = useState('')
  const [userEmail, setUserEmail] = useState('')
  const [role, setRole] = useState<Role>('System Administrator')
  const [mustChangePassword, setMustChangePassword] = useState(false)
  const redirectingStudent = useRef(false)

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
        if (redirectingStudent.current) return
        const here = `${window.location.pathname}${window.location.search}`
        setAuthState('checking')
        router.replace(here === '/' ? '/login' : `/login?next=${encodeURIComponent(here)}`)
      } else if (session.role === 'Student' && !allowStudent) {
        // Staff frontend: a Student session belongs on the separate student
        // portal. The portal itself passes `allowStudent`, otherwise reusing this
        // shell would sign its own users out and bounce them back to /login.
        if (redirectingStudent.current) return
        redirectingStudent.current = true
        setAuthState('checking')
        void signOut().then(() => {
          window.location.assign(
            (process.env.NEXT_PUBLIC_STUDENT_PORTAL_URL ?? 'http://localhost:3002').replace(/\/+$/, ''),
          )
        })
      } else {
        setUserName(session.name)
        setUserEmail(session.email)
        setRole(toRole(session.role))
        setMustChangePassword(session.mustChangePassword === true)
        setAuthState('in')
      }
    }
    check()
    return onSessionChange(check)
  }, [allowStudent, router])

  const handleLogout = async () => {
    await signOut()
    router.replace('/login')
  }

  if (authState !== 'in') return null

  if (mustChangePassword) return <FirstLoginChange name={userName} onDone={() => setMustChangePassword(false)} />

  const content = page === 'Dashboard' ? renderRoleDashboard(role, setPage, userName)
    : page === 'Department Workspace' ? <DepartmentWorkspace role={role} userName={userName} setPage={setPage} />
    : page === 'User Management' ? <UserManagement />
    : page === 'Profile' ? <Profile name={userName} email={userEmail} role={role} />
    : page === 'Applications' ? <ApplicationsPage setPage={setPage} role={role} />
    : page === 'My Application' ? <StudentPortalApplications setPage={setPage} />
    : page === 'Registration' ? <StudentPortalRegistration setPage={setPage} />
    : page === 'Fees' ? <StudentPortalFees setPage={setPage} />
    : page === 'Application Approvals' ? <ApprovalStatusPage role={role} setPage={setPage} />
    : page === 'New Application' ? (role === 'Admissions Officer' || role === 'System Administrator' ? <NewApplicationPage setPage={setPage} role={role} /> : <AccessDenied message="Only Admissions Officers and Administrators may create applications." />)
    : page === 'HOD Review' ? <HodWorkspace setPage={setPage} userName={userName} />
    : page === 'Dean Approval' ? <DeanWorkspace setPage={setPage} userName={userName} />
    : page === 'VC Signatures' ? <VcLiveWorkspace userName={userName} />
    : page === 'Admitted Students' ? <StudentsPage role={role} setPage={setPage} />
    : page === 'Lecturers' ? <LecturersPage role={role} setPage={setPage} />
    : page === 'Programs' ? <ProgramsPage role={role} setPage={setPage} />
    : page === 'Program Units' ? <UnitsPage role={role} setPage={setPage} />
    : page === 'Academic Years' ? <AcademicYearsPage role={role} setPage={setPage} />
    : page === 'Semesters' ? <SemestersPage role={role} setPage={setPage} />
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
    : page === 'Admission Flow' ? <AdmissionFlowPage />
    : <PlaceholderPage page={page} setPage={setPage} />

  return <div className="app-shell"><Sidebar page={page} setPage={setPage} open={open} setOpen={setOpen} onLogout={handleLogout} role={role} userName={userName} /><div className="main-shell"><Header page={page} onMenu={() => setOpen(true)} onLogout={handleLogout} role={role} userName={userName} /><main className="main-content">{content}</main><footer className="footer">Chuka University <span>•</span> Student Admissions & Registration System <span>•</span> v1.0.0 <span>•</span> <ApiStatus /></footer></div></div>
}
