/**
 * Role-specific dashboard screens (UI prototype, mock data only).
 * Role switching is a frontend preview feature — no real authorization.
 */
'use client'

import { useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowUp,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleDollarSign,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Mail,
  MoreHorizontal,
  Plus,
  UserCircle,
  Users,
  WalletCards,
  XCircle,
} from 'lucide-react'

import { Badge, DataTable, StatCard } from '@/components/shared'
import { applications, feeTransactions, lecturerCourses, seedRegistrations, students, systemActivity, type StudentRegistration } from '@/lib/mock-data'

type PageSetter = (page: string) => void

const initials = (name: string) => name.split(' ').map((part) => part[0]).join('').toUpperCase().slice(0, 2)

/* ------------------------------------------------------------------ */
/* Administrator                                                        */
/* ------------------------------------------------------------------ */

export function AdminDashboard({ setPage }: { setPage: PageSetter }) {
  const regs: StudentRegistration[] = seedRegistrations
  const pending = regs.filter((r) => r.status === 'Pending').length

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administration</p>
          <h2>Administrator dashboard</h2>
          <p className="muted">System-wide user, registration and operations overview for Chuka University.</p>
        </div>
        <button className="button primary" onClick={() => setPage('User Management')}><Plus /> Manage users</button>
      </div>

      <div className="stat-grid">
        <StatCard label="Total Users" value="214" note="6.0% from last month" icon={Users} tone="green" />
        <StatCard label="Student Registrations" value="1,284" note="12.5% from last month" icon={GraduationCap} tone="green" />
        <StatCard label="Pending Approvals" value={String(pending)} note="awaiting admin review" icon={ClipboardCheck} tone="amber" />
        <StatCard label="Applications (2026/27)" value="1,284" note="8.2% from last month" icon={FileText} tone="purple" />
        <StatCard label="Inactive Accounts" value="4" note="review access regularly" icon={AlertCircle} tone="red" />
      </div>

      <div className="content-grid">
        <section className="panel">
          <div className="panel-heading"><div><h3>Recent system activity</h3><p className="muted">Latest actions across modules</p></div><button className="more-button"><MoreHorizontal /></button></div>
          <div className="activity-feed">
            {systemActivity.slice(0, 5).map((item) => (
              <div className="approval-row" key={item.id}>
                <div className="avatar applicant"><UserCircle /></div>
                <div><strong>{item.title}</strong><span>{item.meta}</span></div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading"><div><h3>Administration shortcuts</h3><p className="muted">Jump into common tasks</p></div><Badge tone="amber">{pending} pending</Badge></div>
          <div className="shortcut-list">
            <button onClick={() => setPage('User Management')}><Users /> Manage staff accounts</button>
            <button onClick={() => setPage('User Management')}><CheckCircle2 /> Review student registrations<Badge tone="amber">{pending}</Badge></button>
            <button onClick={() => setPage('Applications')}><FileText /> Applications register</button>
            <button onClick={() => setPage('Admitted Students')}><GraduationCap /> Admitted students</button>
            <button onClick={() => setPage('System Settings')}><LayoutDashboard /> System settings</button>
          </div>
        </section>
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Registrar                                                            */
/* ------------------------------------------------------------------ */

export function RegistrarDashboard({ setPage }: { setPage: PageSetter }) {
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Academic Registry</p>
          <h2>Registrar dashboard</h2>
          <p className="muted">Student records and semester registration health.</p>
        </div>
        <button className="button primary" onClick={() => setPage('Semester Registration')}><Plus /> New semester registration</button>
      </div>

      <div className="stat-grid">
        <StatCard label="Registered Students" value="1,298" note="across all programmes" icon={GraduationCap} tone="green" />
        <StatCard label="Semester Registrations" value="862" note="2026/27 · Sept intake" icon={ClipboardCheck} tone="green" />
        <StatCard label="Pending Approvals" value="56" note="queue for registry review" icon={BookOpen} tone="amber" />
        <StatCard label="Unit Registrations" value="9,431" note="this semester" icon={CalendarDays} tone="purple" />
        <StatCard label="Deferred Students" value="14" note="require follow-up" icon={AlertCircle} tone="red" />
      </div>

      <div className="content-grid bottom-grid">
        <section className="panel">
          <div className="panel-heading"><div><h3>Registration status summary</h3><p className="muted">2026/27 · September intake</p></div><button className="more-button"><MoreHorizontal /></button></div>
          <div className="status-summary">
            <div><Badge tone="green">Approved</Badge><strong>944</strong><span>students fully registered</span></div>
            <div><Badge tone="amber">Pending</Badge><strong>268</strong><span>awaiting approval or payment</span></div>
            <div><Badge tone="red">Rejected</Badge><strong>86</strong><span>documents to be corrected</span></div>
            <div><Badge tone="blue">Deferred</Badge><strong>14</strong><span>approved for next intake</span></div>
          </div>
          <div className="panel-footer-link">
            <button className="link-button" onClick={() => setPage('Registration Report')}>Open registration report <ArrowUp /></button>
          </div>
        </section>
        <section className="panel table-panel">
          <div className="panel-heading"><div><h3>Recent student records</h3><p className="muted">Latest registrations processed</p></div><button className="link-button" onClick={() => setPage('Admitted Students')}>View all <ArrowUp /></button></div>
          <DataTable rows={students.slice(0, 4)} type="students" onView={() => setPage('Admitted Students')} />
        </section>
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Finance Officer                                                      */
/* ------------------------------------------------------------------ */

export function FinanceDashboard({ setPage }: { setPage: PageSetter }) {
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Finance Office</p>
          <h2>Finance dashboard</h2>
          <p className="muted">Fee collection, balances and payment activity.</p>
        </div>
        <button className="button primary" onClick={() => setPage('Fee Payments')}><Plus /> Record payment</button>
      </div>

      <div className="stat-grid">
        <StatCard label="Fees Collected (YTD)" value="KES 84.2M" note="14.6% from last month" icon={CircleDollarSign} tone="green" />
        <StatCard label="Outstanding Balances" value="KES 12.6M" note="218 students below threshold" icon={WalletCards} tone="amber" />
        <StatCard label="Payments Today" value="312" note="KES 2.4M collected today" icon={CheckCircle2} tone="green" />
        <StatCard label="Fee Clearance Centre" value="86" note="awaiting clearance review" icon={ClipboardCheck} tone="amber" />
        <StatCard label="Below Fee Threshold" value="118" note="3.4% from last month" icon={AlertCircle} tone="red" />
      </div>

      <div className="content-grid">
        <section className="panel">
          <div className="panel-heading"><div><h3>Recent transactions</h3><p className="muted">Latest fee movements</p></div><button className="link-button" onClick={() => setPage('Fee Payments')}>View all <ArrowUp /></button></div>
          <div className="activity-feed">
            {feeTransactions.slice(0, 5).map((t) => (
              <div className="approval-row" key={t.ref}>
                <div className="avatar applicant">{initials(t.student)}</div>
                <div><strong>{t.student} · {t.amount}</strong><span>{t.detail} · {t.method} · {t.date}</span></div>
                <Badge tone={t.status === 'Paid' ? 'green' : 'amber'}>{t.status}</Badge>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><h3>Finance shortcuts</h3><p className="muted">Common finance tasks</p></div></div>
          <div className="shortcut-list">
            <button onClick={() => setPage('Fee Payments')}><WalletCards /> Record a fee payment</button>
            <button onClick={() => setPage('Fee Balances')}><CircleDollarSign /> Review fee balances</button>
            <button onClick={() => setPage('Student Charges')}><FileText /> Manage student charges</button>
            <button onClick={() => setPage('Fee Reports')}><LayoutDashboard /> Open fee reports</button>
          </div>
        </section>
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Lecturer                                                             */
/* ------------------------------------------------------------------ */

export function LecturerDashboard({ setPage }: { setPage: PageSetter }) {
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">School of Computing</p>
          <h2>Lecturer dashboard</h2>
          <p className="muted">Your assigned courses, class lists and teaching activities.</p>
        </div>
        <button className="button outline" onClick={() => setPage('Admitted Students')}><Users /> Open class lists</button>
      </div>

      <div className="stat-grid">
        <StatCard label="Assigned Courses" value="4" note="Sept 2026 semester" icon={BookOpen} tone="green" />
        <StatCard label="Enrolled Students" value="312" note="across all courses" icon={Users} tone="green" />
        <StatCard label="Pending Grading" value="18" note="3 assignments outstanding" icon={ClipboardCheck} tone="amber" />
        <StatCard label="Classes This Week" value="9" note="next: CSC 3101 · Tue 11 AM" icon={CalendarDays} tone="purple" />
        <StatCard label="Consultation Bookings" value="6" note="this week" icon={UserCircle} tone="red" />
      </div>

      <div className="content-grid">
        <section className="panel">
          <div className="panel-heading"><div><h3>My courses</h3><p className="muted">September 2026 semester</p></div><button className="more-button"><MoreHorizontal /></button></div>
          <div className="activity-feed">
            {lecturerCourses.map((c) => (
              <div className="approval-row" key={c.code}>
                <div className="avatar applicant">{c.code.replace(/\s/g, '')}</div>
                <div><strong>{c.code} · {c.title}</strong><span>{c.semester}</span></div>
                <div className="course-meta"><Badge tone="neutral">{c.students} students</Badge><button className="view-button" onClick={() => setPage('Admitted Students')}>Class list</button></div>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><h3>Quick actions</h3><p className="muted">Course-related activities</p></div></div>
          <div className="shortcut-list">
            <button onClick={() => setPage('Admitted Students')}><Users /> View class list & attendance</button>
            <button onClick={() => setPage('Unit Registration')}><ClipboardCheck /> Approve unit registrations</button>
            <button onClick={() => setPage('Registration Report')}><LayoutDashboard /> Open registration reports</button>
            <button onClick={() => setPage('Program Units')}><BookOpen /> Manage course units</button>
          </div>
        </section>
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Student                                                              */
/* ------------------------------------------------------------------ */

function RegistrationStatusPanel({ setPage }: { setPage: PageSetter }) {
  const [status, setStatus] = useState<'Pending' | 'Approved' | 'Rejected'>('Approved')

  // Demo default: show the approved state, with the select offering all three
  // states (Pending / Approved / Rejected) for preview purposes.
  return (
    <section className="panel">
      <div className="panel-heading">
        <div><h3>My registration status</h3><p className="muted">Administrator review of your student registration</p></div>
        <select
          className="state-preview"
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof status)}
          aria-label="Preview registration status"
        >
          <option value="Pending">Pending</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
        </select>
      </div>

      {status === 'Pending' && (
        <div className={`status-banner pending`}>
          <ClipboardCheck />
          <div>
            <strong>Registration pending administrator approval</strong>
            <p>Your registration has been received and is with the Chuka University registry for review. This usually takes 1–2 working days. You will be able to register for units once it is approved.</p>
          </div>
        </div>
      )}

      {status === 'Approved' && (
        <div className={`status-banner approved`}>
          <CheckCircle2 />
          <div>
            <strong>Your registration has been approved</strong>
            <p>Welcome to Chuka University. Your student account is active — you can now register for the current semester and view your fee statement.</p>
            <div className="status-actions">
              <button className="button primary" onClick={() => setPage('Semester Registration')}>Begin semester registration</button>
              <button className="button outline" onClick={() => setPage('Fee Payments')}>View fee statement</button>
            </div>
          </div>
        </div>
      )}

      {status === 'Rejected' && (
        <div className={`status-banner rejected`}>
          <XCircle />
          <div>
            <strong>Registration not approved</strong>
            <p>Your registration could not be approved because the submitted details could not be verified against the applicant records. Please contact the registry or resubmit with corrected details.</p>
            <div className="status-actions">
              <a className="button outline" href="mailto:registry@chuka.ac.ke"><Mail /> Contact registry</a>
              <button className="button primary" onClick={() => setPage('Semester Registration')}>Resubmit registration</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export function StudentDashboard({ name, setPage }: { name: string; setPage: PageSetter }) {
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Student Portal</p>
          <h2>Welcome, {name.split(' ')[0]}</h2>
          <p className="muted">Track your admission, registration and fee status for 2026/27.</p>
        </div>
        <button className="button primary" onClick={() => setPage('Semester Registration')}><Plus /> Register for semester</button>
      </div>

      <div className="stat-grid">
        <StatCard label="Application Status" value="Approved" note="APP-2026-00418" icon={FileText} tone="green" />
        <StatCard label="Registration Status" value="Approved" note="registrar review complete" icon={ClipboardCheck} tone="green" />
        <StatCard label="Current Semester" value="2026/27 · Sem 1" note="Sept 2026 intake" icon={CalendarDays} tone="purple" />
        <StatCard label="Fee Balance" value="KES 23,400" note="due 30 Nov 2026" icon={CircleDollarSign} tone="amber" />
        <StatCard label="Units Registered" value="8 of 8" note="semester registration complete" icon={BookOpen} tone="green" />
      </div>

      <div className="content-grid bottom-grid">
        <RegistrationStatusPanel setPage={setPage} />

        <div className="student-side">
          <section className="panel">
            <div className="panel-heading"><div><h3>Recent notifications</h3><p className="muted">Updates from Chuka University</p></div><button className="more-button"><MoreHorizontal /></button></div>
            <div className="activity-feed">
              <div className="approval-row"><div className="avatar applicant"><CheckCircle2 /></div><div><strong>Semester registration closes 30 Oct 2026</strong><span>Registry · 2 days ago</span></div></div>
              <div className="approval-row"><div className="avatar applicant"><Check /></div><div><strong>Payment PAY-2026-1942 received</strong><span>Finance · KES 82,500 · 3 days ago</span></div></div>
              <div className="approval-row"><div className="avatar applicant"><FileText /></div><div><strong>Provisional admission letter available</strong><span>Admissions · 1 week ago</span></div></div>
            </div>
          </section>
          <section className="panel">
            <div className="panel-heading"><div><h3>Next steps</h3><p className="muted">Your remaining checklist</p></div></div>
            <div className="activity-feed">
              <div className="approval-row"><div className="avatar applicant">1</div><div><strong>Confirm unit registration</strong><span>8 units selected · awaiting your confirmation</span></div><button className="view-button" onClick={() => setPage('Unit Registration')}>Open</button></div>
              <div className="approval-row"><div className="avatar applicant">2</div><div><strong>Clear fee balance</strong><span>KES 23,400 outstanding</span></div><button className="view-button" onClick={() => setPage('Fee Payments')}>Pay</button></div>
              <div className="approval-row"><div className="avatar applicant">3</div><div><strong>Collect student ID</strong><span>Ready at the registry office</span></div><button className="view-button" onClick={() => setPage('Semester Registration')}>Details</button></div>
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
