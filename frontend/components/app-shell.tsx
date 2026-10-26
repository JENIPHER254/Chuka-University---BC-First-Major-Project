'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getSession, onSessionChange, signOut } from '@/lib/auth'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  ClipboardCheck,
  Eye,
  FileCheck2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Trash2,
  Users,
  UserCircle,
  WalletCards,
  X,
} from 'lucide-react'

const navGroups = [
  { label: 'Admissions', items: [['Dashboard', LayoutDashboard], ['Applications', FileText], ['Application Approvals', ClipboardCheck], ['Admitted Students', GraduationCap], ['Admission Letters', FileCheck2]] },
  { label: 'Academic Setup', items: [['Programs', BookOpen], ['Program Units', SlidersHorizontal], ['Academic Years', CalendarDays], ['Semesters', CalendarDays]] },
  { label: 'Registration', items: [['Semester Registration', ClipboardCheck], ['Unit Registration', BookOpen]] },
  { label: 'Finance', items: [['Student Charges', CircleDollarSign], ['Fee Payments', WalletCards], ['Fee Balances', CircleDollarSign]] },
  { label: 'Reports', items: [['Applications Register', BarChart3], ['Approval Status', BarChart3], ['Admissions Report', BarChart3], ['Registration Report', BarChart3], ['Fee Reports', BarChart3]] },
  { label: 'Administration', items: [['User Management', Users], ['System Settings', Settings]] },
] as const

const applications = [
  { no: 'APP-2026-00418', name: 'Amina Wanjiku', gender: 'Female', program: 'BSc. Computer Science', intake: 'September', year: '2026/27', date: '18 Aug 2026', fee: 'Paid', status: 'Approved' },
  { no: 'APP-2026-00417', name: 'Daniel Otieno', gender: 'Male', program: 'BCom. Finance', intake: 'September', year: '2026/27', date: '18 Aug 2026', fee: 'Paid', status: 'Pending' },
  { no: 'APP-2026-00416', name: 'Grace Njeri', gender: 'Female', program: 'BSc. Agriculture', intake: 'September', year: '2026/27', date: '17 Aug 2026', fee: 'Paid', status: 'Under Review' },
  { no: 'APP-2026-00415', name: 'Samuel Kibet', gender: 'Male', program: 'BSc. Nursing', intake: 'January', year: '2026/27', date: '17 Aug 2026', fee: 'Pending', status: 'Pending' },
  { no: 'APP-2026-00414', name: 'Mariam Hassan', gender: 'Female', program: 'LLB. Law', intake: 'September', year: '2026/27', date: '16 Aug 2026', fee: 'Paid', status: 'Approved' },
]

const students = [
  { admission: 'ADM-2026-00184', name: 'Amina Wanjiku', gender: 'Female', program: 'BSc. Computer Science', year: '2026/27', date: '21 Aug 2026', status: 'Active' },
  { admission: 'ADM-2026-00183', name: 'Mariam Hassan', gender: 'Female', program: 'LLB. Law', year: '2026/27', date: '20 Aug 2026', status: 'Active' },
  { admission: 'ADM-2026-00182', name: 'Peter Mwangi', gender: 'Male', program: 'BSc. Agriculture', year: '2026/27', date: '20 Aug 2026', status: 'Active' },
  { admission: 'ADM-2026-00181', name: 'Lucy Atieno', gender: 'Female', program: 'BCom. Finance', year: '2026/27', date: '19 Aug 2026', status: 'Active' },
]

function Badge({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'green' | 'amber' | 'red' | 'neutral' }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

function Sidebar({ page, setPage, open, setOpen, onLogout }: { page: string; setPage: (value: string) => void; open: boolean; setOpen: (value: boolean) => void; onLogout: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false)
  return <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
    <div className="brand"><div className="brand-mark"><GraduationCap /></div><div><strong>University ERP</strong><span>Admissions & Registration</span></div><button className="mobile-close" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button></div>
    <div className="sidebar-scroll">
      {navGroups.map((group) => <div className="nav-group" key={group.label}><div className="nav-label">{group.label}</div>{group.items.map(([label, Icon]) => <button key={label} onClick={() => { setPage(label); setOpen(false) }} className={`nav-item ${page === label ? 'active' : ''}`}><Icon /><span>{label}</span></button>)}</div>)}
    </div>
    <div className="sidebar-footer-wrap">
      <button className="sidebar-footer" onClick={() => setMenuOpen((value) => !value)} aria-expanded={menuOpen} aria-label="Open user menu"><div className="avatar">SA</div><div><strong>Sarah Admin</strong><span>Super Administrator</span></div><ChevronDown className={`more ${menuOpen ? 'rotated' : ''}`} /></button>
      {menuOpen && <>
        <button className="user-menu-backdrop" aria-label="Close user menu" onClick={() => setMenuOpen(false)} />
        <div className="user-menu" role="menu">
          <button onClick={() => { setMenuOpen(false); setPage('Profile'); setOpen(false) }}><UserCircle /> My profile</button>
          <div className="user-menu-divider" />
          <button className="user-menu-logout" onClick={() => { setMenuOpen(false); onLogout() }}><LogOut /> Sign out</button>
        </div>
      </>}
    </div>
  </aside>
}

function Header({ page, onMenu, onLogout }: { page: string; onMenu: () => void; onLogout: () => void }) {
  return <header className="topbar"><button className="menu-button" onClick={onMenu} aria-label="Open navigation"><Menu /></button><div><div className="breadcrumb">Admissions <span>/</span> {page}</div><h1>{page}</h1></div><div className="header-actions"><button className="icon-button" aria-label="Notifications"><Bell /><i /></button><button className="icon-button logout-button" onClick={onLogout} title="Sign out" aria-label="Sign out"><LogOut /></button><div className="header-user"><div className="avatar small">SA</div><div><strong>Sarah Admin</strong><span>Administrator</span></div><ChevronDown /></div></div></header>
}

function StatCard({ label, value, note, icon: Icon, tone }: { label: string; value: string; note: string; icon: typeof Users; tone: string }) {
  return <div className={`stat-card ${tone}`}><div className="stat-top"><span>{label}</span><Icon /></div><strong>{value}</strong><div className="stat-note"><ArrowUp /> {note}</div></div>
}

function Dashboard({ setPage }: { setPage: (value: string) => void }) {
  return <>
    <div className="page-heading"><div><p className="eyebrow">Monday, 24 August 2026</p><h2>Good morning, Sarah</h2><p className="muted">Here&apos;s what&apos;s happening across admissions today.</p></div><button className="button primary" onClick={() => setPage('New Application')}><Plus /> New application</button></div>
    <div className="stat-grid"><StatCard label="Total Applications" value="1,284" note="12.5% from last month" icon={FileText} tone="green" /><StatCard label="Pending Approvals" value="86" note="8.2% from last month" icon={ClipboardCheck} tone="amber" /><StatCard label="Approved Applications" value="964" note="18.4% from last month" icon={Check} tone="green" /><StatCard label="Admitted Students" value="742" note="10.1% from last month" icon={GraduationCap} tone="purple" /><StatCard label="Below Fee Threshold" value="118" note="3.4% from last month" icon={AlertCircle} tone="red" /></div>
    <div className="content-grid"><section className="panel chart-panel"><div className="panel-heading"><div><h3>Applications overview</h3><p className="muted">Application volume by month</p></div><button className="select-button">This year <ChevronDown /></button></div><div className="chart"><div className="chart-y"><span>400</span><span>300</span><span>200</span><span>100</span><span>0</span></div><div className="chart-area"><div className="grid-lines"><i /><i /><i /><i /><i /></div><svg viewBox="0 0 700 220" preserveAspectRatio="none" aria-label="Applications trend chart"><path d="M0 170 C45 140, 65 160, 105 125 S165 150, 205 100 S270 132, 310 85 S370 120, 410 72 S470 105, 510 50 S570 80, 610 35 S665 62, 700 20" fill="none" stroke="#008f6b" strokeWidth="3" /><path d="M0 180 C45 170, 65 174, 105 155 S165 170, 205 130 S270 160, 310 118 S370 150, 410 105 S470 133, 510 90 S570 113, 610 80 S665 93, 700 70" fill="none" stroke="#c5a24b" strokeWidth="2" strokeDasharray="6 5" /></svg><div className="chart-x"><span>Jan</span><span>Feb</span><span>Mar</span><span>Apr</span><span>May</span><span>Jun</span><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span><span>Dec</span></div></div></div><div className="legend"><span><i className="dot green" />Applications</span><span><i className="dot gold" />Approved</span></div></section><section className="panel"><div className="panel-heading"><div><h3>Application status</h3><p className="muted">Current academic year</p></div><button className="more-button"><MoreHorizontal /></button></div><div className="donut-wrap"><div className="donut"><div><strong>1,284</strong><span>Total</span></div></div><div className="donut-legend"><span><i className="dot green" />Approved <b>75%</b></span><span><i className="dot gold" />Pending <b>12%</b></span><span><i className="dot green" />Under review <b>8%</b></span><span><i className="dot gray" />Rejected <b>5%</b></span></div></div></section></div>
    <div className="content-grid bottom-grid"><section className="panel table-panel"><div className="panel-heading"><div><h3>Recent applications</h3><p className="muted">Latest submissions requiring attention</p></div><button className="link-button" onClick={() => setPage('Applications')}>View all <ArrowUp /></button></div><DataTable rows={applications.slice(0, 4)} type="applications" onView={() => setPage('Application Details')} /></section><section className="panel approvals"><div className="panel-heading"><div><h3>Pending approvals</h3><p className="muted">Your action is required</p></div><Badge tone="amber">12 pending</Badge></div>{applications.filter((a) => a.status !== 'Approved').slice(0, 3).map((a) => <div className="approval-row" key={a.no}><div className="avatar applicant">{a.name.split(' ').map((n) => n[0]).join('')}</div><div><strong>{a.name}</strong><span>{a.program}</span></div><button className="view-button" onClick={() => setPage('Application Details')}>Review</button></div>)}</section></div>
  </>
}const pageSizes = [10, 25, 50, 100]

function rowKey(row: Record<string, unknown>, type: string, index: number) {
  return String(row.no ?? row.admission ?? `${type}-${index}`)
}

function DataTable({ rows, type, onView }: { rows: any[]; type: 'applications' | 'students'; onView: () => void }) {
  const [pageNum, setPageNum] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [hidden, setHidden] = useState<Set<string>>(new Set())

  // Deleted rows disappear from this session's paging and numbering.
  const data = useMemo(() => rows.filter((row, index) => !hidden.has(rowKey(row, type, index))), [rows, hidden, type])

  const totalPages = Math.max(1, Math.ceil(data.length / pageSize))
  const currentPage = Math.min(Math.max(1, pageNum), totalPages)
  const start = (currentPage - 1) * pageSize
  const visibleRows = data.slice(start, start + pageSize)

  // Keep the page marker in range when filtering shrinks the dataset.
  useEffect(() => { if (pageNum !== currentPage) setPageNum(currentPage) }, [pageNum, currentPage])

  const deleteRow = (key: string) => {
    if (!window.confirm('Delete this record? This action cannot be undone.')) return
    setHidden((prev) => new Set(prev).add(key))
  }

  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th className="num-col">#</th>
            {type === 'applications' ? <><th>Application</th><th>Applicant</th><th>Program</th><th>Intake</th><th>Fee status</th><th>Approval</th></> : <><th>Admission no.</th><th>Student</th><th>Program</th><th>Academic year</th><th>Admission date</th><th>Status</th></>}
            <th className="actions-col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {visibleRows.length === 0 && <tr><td colSpan={8} className="table-empty">No records found. Adjust your filters to see more results.</td></tr>}
          {visibleRows.map((row, index) => {
            const key = rowKey(row, type, rows.indexOf(row))
            return (
              <tr key={key}>
                <td className="num-col"><span className="row-number">{start + index + 1}</span></td>
                <td><strong>{row.no || row.admission}</strong><span className="cell-sub">{row.date}</span></td>
                <td><div className="person-cell"><div className="avatar applicant">{row.name.split(' ').map((n: string) => n[0]).join('')}</div><div><strong>{row.name}</strong><span>{row.gender}</span></div></div></td>
                <td>{row.program}</td>
                {type === 'applications' ? <><td>{row.intake}<span className="cell-sub">{row.year}</span></td><td><Badge tone={row.fee === 'Paid' ? 'green' : 'amber'}>{row.fee}</Badge></td><td><Badge tone={row.status === 'Approved' ? 'green' : row.status === 'Under Review' ? 'green' : 'amber'}>{row.status}</Badge></td></> : <><td>{row.year}</td><td>{row.date}</td><td><Badge tone="green">{row.status}</Badge></td></>}
                <td className="actions-col">
                  <div className="action-buttons">
                    <button className="row-action" title="View details" onClick={onView} aria-label="View details"><Eye /></button>
                    <button className="row-action" title="Edit record" onClick={onView} aria-label="Edit record"><Pencil /></button>
                    <button className="row-action danger" title="Delete record" onClick={() => deleteRow(key)} aria-label="Delete record"><Trash2 /></button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="pagination">
        <span>Showing {data.length === 0 ? 0 : start + 1}–{Math.min(start + pageSize, data.length)} of {data.length}</span>
        <div className="pagination-controls">
          <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPageNum(1) }} aria-label="Rows per page">
            {pageSizes.map((size) => <option key={size} value={size}>{size} / page</option>)}
          </select>
          <div className="pagination-pager">
            <button className="pagination-button" disabled={currentPage === 1} onClick={() => setPageNum(currentPage - 1)} aria-label="Previous page"><ChevronLeft /></button>
            <span className="pagination-label">Page {currentPage} of {totalPages}</span>
            <button className="pagination-button" disabled={currentPage === totalPages} onClick={() => setPageNum(currentPage + 1)} aria-label="Next page"><ChevronRight /></button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Applications({ setPage }: { setPage: (value: string) => void }) {
  const [query, setQuery] = useState(''); const [filter, setFilter] = useState('All applications')
  const filtered = useMemo(() => applications.filter((a) => (a.name + a.no + a.program).toLowerCase().includes(query.toLowerCase()) && (filter === 'All applications' || a.status === filter)), [query, filter])
  return <><div className="page-heading"><div><p className="eyebrow">Admissions</p><h2>Applications</h2><p className="muted">Manage and review student applications for 2026/27.</p></div><button className="button primary" onClick={() => setPage('New Application')}><Plus /> New application</button></div><section className="panel table-panel full-panel"><div className="toolbar"><div className="search"><Search /><input placeholder="Search by name, application no. or program" value={query} onChange={(e) => setQuery(e.target.value)} /></div><select value={filter} onChange={(e) => setFilter(e.target.value)}><option>All applications</option><option>Pending</option><option>Approved</option><option>Under Review</option></select><button className="button outline"><SlidersHorizontal /> Filters</button><button className="button outline">Export</button></div><div className="table-summary"><strong>{filtered.length} applications</strong><span>Updated just now</span></div><DataTable rows={filtered} type="applications" onView={() => setPage('Application Details')} /></section></>
}

function NewApplication({ setPage }: { setPage: (value: string) => void }) { const [submitted, setSubmitted] = useState(false); return <><div className="page-heading"><div><p className="eyebrow">Admissions / Applications</p><h2>New application</h2><p className="muted">Create a new student admission application.</p></div><button className="button outline" onClick={() => setPage('Applications')}>Cancel</button></div><div className="form-layout"><div className="form-main">{submitted && <div className="success-banner"><Check /> Application saved as draft. You can continue editing or submit it for review.</div>}<section className="panel form-panel"><div className="form-section"><h3>Personal information</h3><p className="muted">Enter the applicant&apos;s legal details as they appear on official documents.</p><div className="form-grid three"><label>First name *<input placeholder="Enter first name" /></label><label>Middle name<input placeholder="Enter middle name" /></label><label>Last name *<input placeholder="Enter last name" /></label><label>Date of birth *<input type="date" /></label><label>Gender *<select><option>Select gender</option><option>Female</option><option>Male</option></select></label><label>Nationality *<select><option>Kenyan</option><option>Ugandan</option><option>Tanzanian</option></select></label><label>National ID / Passport *<input placeholder="Enter ID number" /></label></div></div><div className="form-section"><h3>Contact information</h3><div className="form-grid two"><label>Email address *<input type="email" placeholder="applicant@example.com" /></label><label>Phone number *<input placeholder="+254 700 000 000" /></label><label className="wide">Physical address<textarea placeholder="Enter residential address" rows={3} /></label></div></div><div className="form-section"><h3>Program selection</h3><div className="form-grid two"><label>Program *<select><option>Select a program</option><option>BSc. Computer Science</option><option>BCom. Finance</option><option>BSc. Agriculture</option><option>BSc. Nursing</option><option>LLB. Law</option></select></label><label>Intake *<select><option>September 2026</option><option>January 2027</option></select></label><label>Academic year *<select><option>2026/27</option></select></label></div></div><div className="form-section"><h3>Supporting documents</h3><p className="muted">Upload clear PDF or image copies. Maximum file size is 5MB per document.</p><div className="upload-box"><FileText /><strong>Drop files here or <span>browse</span></strong><small>National ID, academic certificates and passport photo</small></div></div><div className="form-actions"><button className="button outline" onClick={() => setSubmitted(true)}>Save as draft</button><button className="button primary" onClick={() => { setSubmitted(true); setPage('Application Details') }}>Submit application <ArrowUp /></button></div></section></div><aside className="form-aside"><div className="panel progress-panel"><h3>Application progress</h3>{['Personal information', 'Contact information', 'Program selection', 'Supporting documents', 'Review & submit'].map((item, i) => <div className={`progress-item ${i === 0 ? 'current' : ''}`} key={item}><span>{i < 1 ? <Check /> : i + 1}</span>{item}</div>)}</div><div className="panel info-panel"><AlertCircle /><div><strong>Required information</strong><p>Fields marked with an asterisk (*) are required before submission.</p></div></div></aside></div></> }

function ApplicationDetails({ setPage }: { setPage: (value: string) => void }) { const [status, setStatus] = useState('Pending'); return <><div className="page-heading"><div><button className="back-button" onClick={() => setPage('Applications')}>← Back to applications</button><h2>Application details</h2><p className="muted">APP-2026-00417 · Submitted 18 Aug 2026</p></div><div className="heading-actions"><button className="button outline">Print</button><button className="button primary" onClick={() => setStatus('Approved')}><Check /> Approve application</button></div></div><section className="panel applicant-header"><div className="avatar large">DO</div><div><h3>Daniel Otieno</h3><p className="muted">BCom. Finance · September 2026 intake</p><div className="header-badges"><Badge tone={status === 'Approved' ? 'green' : 'amber'}>{status}</Badge><Badge tone="green">Application fee paid</Badge></div></div><button className="more-button"><MoreHorizontal /></button></section><div className="detail-grid"><section className="panel"><div className="panel-heading"><h3>Approval workflow</h3><Badge tone={status === 'Approved' ? 'green' : 'amber'}>{status}</Badge></div><div className="timeline">{[['Applicant submission', '18 Aug 2026, 10:42 AM', 'Application submitted successfully'], ['HOD review', 'Pending', 'Awaiting review by Head of Department'], ['Dean review', 'Pending', 'Will be available after HOD approval'], ['Final decision', status === 'Approved' ? 'Approved just now' : 'Pending', status === 'Approved' ? 'Application approved for admission' : 'Final admission decision']].map(([title, time, desc], i) => <div className={`timeline-item ${i === 0 || (i === 3 && status === 'Approved') ? 'done' : ''}`} key={title}><span>{i === 0 || (i === 3 && status === 'Approved') ? <Check /> : i + 1}</span><div><strong>{title}</strong><small>{time}</small><p>{desc}</p></div></div>)}</div>{status !== 'Approved' && <div className="workflow-actions"><button className="button outline" onClick={() => setStatus('Returned')}>Return for correction</button><button className="button danger" onClick={() => setStatus('Rejected')}>Reject</button></div>}</section><section className="panel"><div className="panel-heading"><h3>Applicant information</h3><button className="link-button">Edit</button></div><div className="detail-list"><div><span>Full name</span><strong>Daniel Otieno</strong></div><div><span>Gender</span><strong>Male</strong></div><div><span>Date of birth</span><strong>14 February 2005</strong></div><div><span>Nationality</span><strong>Kenyan</strong></div><div><span>Email address</span><strong>daniel.otieno@email.com</strong></div><div><span>Phone number</span><strong>+254 712 345 678</strong></div></div></section></div></> }

function Profile() {
  return <><div className="page-heading"><div><p className="eyebrow">Administration</p><h2>My profile</h2><p className="muted">Manage your administrator account and access details.</p></div><button className="button primary"><Check /> Save changes</button></div><div className="profile-grid"><section className="panel profile-card"><div className="profile-identity"><div className="avatar profile-avatar">SA</div><div><h3>Sarah Admin</h3><p className="muted">Super Administrator</p><Badge tone="green">Active account</Badge></div></div><div className="profile-fields"><label>Full name<input defaultValue="Sarah Admin" /></label><label>Email address<input type="email" defaultValue="sarah.admin@university.edu" /></label><label>Phone number<input defaultValue="+254 700 123 456" /></label><label>Department<input defaultValue="Registry & Admissions" /></label></div></section><section className="panel profile-card"><div className="panel-heading"><div><h3>Access & security</h3><p className="muted">Your current account permissions.</p></div><UserCircle /></div><div className="security-list"><div><span>Role</span><strong>Super Administrator</strong></div><div><span>Last sign in</span><strong>Today, 08:42 AM</strong></div><div><span>Two-factor authentication</span><Badge tone="green">Enabled</Badge></div></div><button className="button outline">Change password</button></section></div></>
}

function GenericPage({ page, setPage }: { page: string; setPage: (value: string) => void }) { const isStudents = page === 'Admitted Students'; const rows = isStudents ? students : applications; return <><div className="page-heading"><div><p className="eyebrow">{isStudents ? 'Admissions' : 'Academic administration'}</p><h2>{page}</h2><p className="muted">{isStudents ? 'View and manage admitted student records.' : 'Manage university records and operational settings.'}</p></div><button className="button primary" onClick={() => setPage(isStudents ? 'New Application' : 'New Application')}><Plus /> {isStudents ? 'Register student' : 'Add new record'}</button></div><section className="panel table-panel full-panel"><div className="toolbar"><div className="search"><Search /><input placeholder={`Search ${page.toLowerCase()}...`} /></div><button className="button outline"><SlidersHorizontal /> Filters</button><button className="button outline">Export</button></div>{isStudents ? <DataTable rows={rows} type="students" onView={() => setPage('Student Details')} /> : <div className="empty-state"><div className="empty-icon"><BookOpen /></div><h3>{page} workspace</h3><p>Manage {page.toLowerCase()} using the controls above. Records will be available when connected to the university API.</p><button className="button outline">Configure {page}</button></div>}</section></> }

export default function AppShell() {
  const router = useRouter()
  const [page, setPage] = useState('Dashboard')
  const [open, setOpen] = useState(false)
  const [authState, setAuthState] = useState<'checking' | 'in'>('checking')

  // Protected workspace: kick unauthenticated visitors to the sign-in page.
  useEffect(() => {
    const check = () => {
      if (!getSession()) {
        setAuthState('checking')
        router.replace('/login')
      } else {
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

  const content = page === 'Dashboard' ? <Dashboard setPage={setPage} /> : page === 'Applications' ? <Applications setPage={setPage} /> : page === 'New Application' ? <NewApplication setPage={setPage} /> : page === 'Application Details' ? <ApplicationDetails setPage={setPage} /> : page === 'Profile' ? <Profile /> : <GenericPage page={page} setPage={setPage} />

  return <div className="app-shell"><Sidebar page={page} setPage={setPage} open={open} setOpen={setOpen} onLogout={handleLogout} /><div className="main-shell"><Header page={page} onMenu={() => setOpen(true)} onLogout={handleLogout} /><main className="main-content">{content}</main><footer className="footer">University ERP <span>•</span> Admissions & Registration System <span>•</span> v1.0.0</footer></div></div>
}
