'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getSession, onSessionChange, signOut } from '@/lib/auth'
import { Badge, DataTable, StatCard } from '@/components/shared'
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
import { ROLES, roleLabel, roleNav, toRole, type Role } from '@/lib/roles'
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

function Sidebar({ page, setPage, open, setOpen, onLogout, role, onRoleChange, userName }: { page: string; setPage: (value: string) => void; open: boolean; setOpen: (value: boolean) => void; onLogout: () => void; role: Role; onRoleChange: (role: Role) => void; userName: string }) {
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
      <button className="sidebar-footer" onClick={() => setMenuOpen((value) => !value)} aria-expanded={menuOpen} aria-label="Open user menu"><div className="avatar">{initials(userName)}</div><div><strong>{userName}</strong><span>{roleLabel(role)} · preview</span></div><ChevronDown className={`more ${menuOpen ? 'rotated' : ''}`} /></button>
      {menuOpen && <>

        <button className="user-menu-backdrop" aria-label="Close user menu" onClick={() => setMenuOpen(false)} />
        <div className="user-menu" role="menu">
          <div className="user-menu-head"><div className="avatar">{initials(userName)}</div><div><strong>{userName}</strong><span>Signed-in session</span></div></div>
          <div className="user-menu-divider" />
          <div className="role-switcher">
            <small>Preview dashboards as (UI only)</small>
            <select value={role} onChange={(e) => onRoleChange(e.target.value as Role)} aria-label="Preview role">
              {ROLES.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
            </select>
          </div>
          <div className="user-menu-divider" />
          <button onClick={() => { setMenuOpen(false); setPage('Profile'); setOpen(false) }}><UserCircle /> My profile</button>
          <button className="user-menu-logout" onClick={() => { setMenuOpen(false); onLogout() }}><LogOut /> Sign out</button>
        </div>
      </>}
    </div>
  </aside>
}

function Header({ page, onMenu, onLogout, role, userName }: { page: string; onMenu: () => void; onLogout: () => void; role: Role; userName: string }) {
  return <header className="topbar"><button className="menu-button" onClick={onMenu} aria-label="Open navigation"><Menu /></button><div><div className="breadcrumb">Chuka University <span>/</span> {page}</div><h1>{page}</h1></div><div className="header-actions"><button className="icon-button" aria-label="Notifications"><Bell /><i /></button><button className="icon-button logout-button" onClick={onLogout} title="Sign out" aria-label="Sign out"><LogOut /></button><div className="header-user"><div className="avatar small">{initials(userName)}</div><div><strong>{userName}</strong><span>{roleLabel(role)} (UI preview)</span></div><ChevronDown /></div></div></header>
}

function Dashboard({ setPage, role }: { setPage: (value: string) => void; role: Role }) {
  // Dean / HOD will typically land here only via preview; render the scoped view.
  if (role === 'Head of Department' || role === 'Dean') return <DepartmentWorkspace role={role} userName="" setPage={setPage} />
  return <>

    <div className="page-heading"><div><p className="eyebrow">Monday, 24 August 2026</p><h2>Admissions overview</h2><p className="muted">Here&apos;s what&apos;s happening across admissions today.</p></div><button className="button primary" onClick={() => setPage('New Application')}><Plus /> New application</button></div>
    <div className="stat-grid"><StatCard label="Total Applications" value="1,284" note="12.5% from last month" icon={FileText} tone="green" /><StatCard label="Pending Approvals" value="86" note="8.2% from last month" icon={ClipboardCheck} tone="amber" /><StatCard label="Approved Applications" value="964" note="18.4% from last month" icon={Check} tone="green" /><StatCard label="Admitted Students" value="742" note="10.1% from last month" icon={GraduationCap} tone="purple" /><StatCard label="Below Fee Threshold" value="118" note="3.4% from last month" icon={AlertCircle} tone="red" /></div>
    <div className="content-grid"><section className="panel chart-panel"><div className="panel-heading"><div><h3>Applications overview</h3><p className="muted">Application volume by month</p></div><button className="select-button">This year <ChevronDown /></button></div><div className="chart"><div className="chart-y"><span>400</span><span>300</span><span>200</span><span>100</span><span>0</span></div><div className="chart-area"><div className="grid-lines"><i /><i /><i /><i /><i /></div><svg viewBox="0 0 700 220" preserveAspectRatio="none" aria-label="Applications trend chart"><path d="M0 170 C45 140, 65 160, 105 125 S165 150, 205 100 S270 132, 310 85 S370 120, 410 72 S470 105, 510 50 S570 80, 610 35 S665 62, 700 20" fill="none" stroke="#008f6b" strokeWidth="3" /><path d="M0 180 C45 170, 65 174, 105 155 S165 170, 205 130 S270 160, 310 118 S370 150, 410 105 S470 133, 510 90 S570 113, 610 80 S665 93, 700 70" fill="none" stroke="#c5a24b" strokeWidth="2" strokeDasharray="6 5" /></svg><div className="chart-x"><span>Jan</span><span>Feb</span><span>Mar</span><span>Apr</span><span>May</span><span>Jun</span><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span><span>Dec</span></div></div></div><div className="legend"><span><i className="dot green" />Applications</span><span><i className="dot gold" />Approved</span></div></section><section className="panel"><div className="panel-heading"><div><h3>Application status</h3><p className="muted">Current academic year</p></div><button className="more-button"><MoreHorizontal /></button></div><div className="donut-wrap"><div className="donut"><div><strong>1,284</strong><span>Total</span></div></div><div className="donut-legend"><span><i className="dot green" />Approved <b>75%</b></span><span><i className="dot gold" />Pending <b>12%</b></span><span><i className="dot green" />Under review <b>8%</b></span><span><i className="dot gray" />Rejected <b>5%</b></span></div></div></section></div>
    <div className="content-grid bottom-grid"><section className="panel table-panel"><div className="panel-heading"><div><h3>Recent applications</h3><p className="muted">Latest submissions requiring attention</p></div><button className="link-button" onClick={() => setPage('Applications')}>View all <ArrowUp /></button></div><DataTable rows={applications.slice(0, 4)} type="applications" onView={() => setPage('Application Details')} /></section><section className="panel approvals"><div className="panel-heading"><div><h3>Pending approvals</h3><p className="muted">Your action is required</p></div><Badge tone="amber">12 pending</Badge></div>{applications.filter((a) => a.status !== 'Approved').slice(0, 3).map((a) => <div className="approval-row" key={a.no}><div className="avatar applicant">{a.name.split(' ').map((n) => n[0]).join('')}</div><div><strong>{a.name}</strong><span>{a.program}</span></div><button className="view-button" onClick={() => setPage('Application Details')}>Review</button></div>)}</section></div>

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

function Profile() {
  return <><div className="page-heading"><div><p className="eyebrow">Administration</p><h2>My profile</h2><p className="muted">Manage your account and access details.</p></div><button className="button primary"><Check /> Save changes</button></div><div className="profile-grid"><section className="panel profile-card"><div className="profile-identity"><div className="avatar profile-avatar">SA</div><div><h3>Sarah Admin</h3><p className="muted">System Administrator</p><Badge tone="green">Active account</Badge></div></div><div className="profile-fields"><label>Full name<input defaultValue="Sarah Admin" /></label><label>Email address<input type="email" defaultValue="sarah.admin@chuka.ac.ke" /></label><label>Phone number<input defaultValue="+254 700 123 456" /></label><label>Department<input defaultValue="ICT Directorate · Chuka University" /></label></div></section><section className="panel profile-card"><div className="panel-heading"><div><h3>Access & security</h3><p className="muted">Your current account permissions.</p></div><UserCircle /></div><div className="security-list"><div><span>Role</span><strong>System Administrator</strong></div><div><span>Last sign in</span><strong>Today, 08:42 AM</strong></div><div><span>Two-factor authentication</span><Badge tone="green">Enabled</Badge></div></div><button className="button outline">Change password</button></section></div></>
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
  const [role, setRole] = useState<Role>('System Administrator')

  // Protected workspace: kick unauthenticated visitors to the sign-in page.
  useEffect(() => {
    const check = () => {
      const session = getSession()
      if (!session) {
        setAuthState('checking')
        router.replace('/login')
      } else {
        setUserName(session.name)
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

  return <div className="app-shell"><Sidebar page={page} setPage={setPage} open={open} setOpen={setOpen} onLogout={handleLogout} role={role} onRoleChange={setRole} userName={userName} /><div className="main-shell"><Header page={page} onMenu={() => setOpen(true)} onLogout={handleLogout} role={role} userName={userName} /><main className="main-content">{content}</main><footer className="footer">Chuka University <span>•</span> Student Admissions & Registration System <span>•</span> v1.0.0</footer></div></div>
}
