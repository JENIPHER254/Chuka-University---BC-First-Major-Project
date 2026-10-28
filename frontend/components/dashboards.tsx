/**
 * Role-specific dashboard screens.
 *
 * Every figure here is either zero or explicitly marked as missing a Business
 * Central source: the dashboards no longer display invented totals.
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

type PageSetter = (page: string) => void

/* ------------------------------------------------------------------ */
/* Administrator                                                        */
/* ------------------------------------------------------------------ */

export function AdminDashboard({ setPage }: { setPage: PageSetter }) {
  // Counters are zero until Business Central is connected and returns real
  // records. Nothing on this dashboard is invented any more.
  const pending = 0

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
        <StatCard label="Total Users" value="0" note="not connected to Business Central yet" icon={Users} tone="green" />
        <StatCard label="Student Registrations" value="0" note="not connected to Business Central yet" icon={GraduationCap} tone="green" />
        <StatCard label="Pending Approvals" value={String(pending)} note="not connected to Business Central yet" icon={ClipboardCheck} tone="amber" />
        <StatCard label="Applications (2026/27)" value="0" note="not connected to Business Central yet" icon={FileText} tone="purple" />
        <StatCard label="Inactive Accounts" value="0" note="not connected to Business Central yet" icon={AlertCircle} tone="red" />
      </div>

      <div className="content-grid">
        <section className="panel">
          <div className="panel-heading"><div><h3>Recent system activity</h3><p className="muted">Latest actions across modules</p></div><button className="more-button"><MoreHorizontal /></button></div>
          <div className="activity-feed">
            <div className="table-empty">No system activity to show. Activity is recorded by the API and Business Central, which are not connected yet.</div>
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
        <StatCard label="Registered Students" value="0" note="not connected to Business Central yet" icon={GraduationCap} tone="green" />
        <StatCard label="Semester Registrations" value="0" note="not connected to Business Central yet" icon={ClipboardCheck} tone="green" />
        <StatCard label="Pending Approvals" value="0" note="not connected to Business Central yet" icon={BookOpen} tone="amber" />
        <StatCard label="Unit Registrations" value="0" note="not connected to Business Central yet" icon={CalendarDays} tone="purple" />
        <StatCard label="Deferred Students" value="0" note="not connected to Business Central yet" icon={AlertCircle} tone="red" />
      </div>

      <div className="content-grid bottom-grid">
        <section className="panel">
          <div className="panel-heading"><div><h3>Registration status summary</h3><p className="muted">2026/27 · September intake</p></div><button className="more-button"><MoreHorizontal /></button></div>
          <div className="status-summary">
            <div><Badge tone="green">Approved</Badge><strong>0</strong><span>students fully registered</span></div>
            <div><Badge tone="amber">Pending</Badge><strong>0</strong><span>awaiting approval or payment</span></div>
            <div><Badge tone="red">Rejected</Badge><strong>0</strong><span>documents to be corrected</span></div>
            <div><Badge tone="blue">Deferred</Badge><strong>0</strong><span>approved for next intake</span></div>
          </div>
          <div className="panel-footer-link">
            <button className="link-button" onClick={() => setPage('Registration Report')}>Open registration report <ArrowUp /></button>
          </div>
        </section>
        <section className="panel table-panel">
          <div className="panel-heading"><div><h3>Recent student records</h3><p className="muted">Latest registrations processed</p></div><button className="link-button" onClick={() => setPage('Admitted Students')}>View all <ArrowUp /></button></div>
          <DataTable rows={[]} type="students" onView={() => setPage('Admitted Students')} />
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
        <StatCard label="Fees Collected (YTD)" value="KES 0" note="no posted receipts in Business Central" icon={CircleDollarSign} tone="green" />
        <StatCard label="Outstanding Balances" value="KES 0" note="no posted invoices in Business Central" icon={WalletCards} tone="amber" />
        <StatCard label="Payments Today" value="0" note="no posted receipts in Business Central" icon={CheckCircle2} tone="green" />
        <StatCard label="Fee Clearance Centre" value="0" note="not connected to Business Central yet" icon={ClipboardCheck} tone="amber" />
        <StatCard label="Below Fee Threshold" value="0" note="not connected to Business Central yet" icon={AlertCircle} tone="red" />
      </div>

      <div className="content-grid">
        <section className="panel">
          <div className="panel-heading"><div><h3>Recent transactions</h3><p className="muted">Latest fee movements</p></div><button className="link-button" onClick={() => setPage('Fee Payments')}>View all <ArrowUp /></button></div>
          <div className="activity-feed">
            <div className="table-empty">No fee transactions yet. Receipts appear here once they are posted in Business Central.</div>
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
        <StatCard label="Assigned Courses" value="0" note="no lecturer source exists in the API yet" icon={BookOpen} tone="green" />
        <StatCard label="Enrolled Students" value="0" note="no lecturer source exists in the API yet" icon={Users} tone="green" />
        <StatCard label="Pending Grading" value="0" note="no lecturer source exists in the API yet" icon={ClipboardCheck} tone="amber" />
        <StatCard label="Classes This Week" value="0" note="no lecturer source exists in the API yet" icon={CalendarDays} tone="purple" />
        <StatCard label="Consultation Bookings" value="0" note="no lecturer source exists in the API yet" icon={UserCircle} tone="red" />
      </div>

      <div className="content-grid">
        <section className="panel">
          <div className="panel-heading"><div><h3>My courses</h3><p className="muted">September 2026 semester</p></div><button className="more-button"><MoreHorizontal /></button></div>
          <div className="activity-feed">
            <div className="table-empty">No courses to show. The API has no lecturer or course-assignment endpoint yet.</div>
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
          <option value="—">Pending</option>
          <option value="—">Approved</option>
          <option value="—">Rejected</option>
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
        <StatCard label="Application Status" value="—" note="no Business Central source yet" icon={FileText} tone="green" />
        <StatCard label="Registration Status" value="—" note="no Business Central source yet" icon={ClipboardCheck} tone="green" />
        <StatCard label="Current Semester" value="—" note="no Business Central source yet" icon={CalendarDays} tone="purple" />
        <StatCard label="Fee Balance" value="—" note="no Business Central source yet" icon={CircleDollarSign} tone="amber" />
        <StatCard label="Units Registered" value="—" note="no Business Central source yet" icon={BookOpen} tone="green" />
      </div>

      <div className="content-grid bottom-grid">
        <RegistrationStatusPanel setPage={setPage} />

        <div className="student-side">
          <section className="panel">
            <div className="panel-heading"><div><h3>Recent notifications</h3><p className="muted">Updates from Chuka University</p></div><button className="more-button"><MoreHorizontal /></button></div>
            <div className="activity-feed">
              <div className="table-empty">No notifications yet. Notices will appear here once the API exposes them.</div>
            </div>
          </section>
          <section className="panel">
            <div className="panel-heading"><div><h3>Next steps</h3><p className="muted">Your remaining checklist</p></div></div>
            <div className="activity-feed">
              <div className="table-empty">
                Your registration and fee items will appear here once the student endpoints are connected.
              </div>
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
