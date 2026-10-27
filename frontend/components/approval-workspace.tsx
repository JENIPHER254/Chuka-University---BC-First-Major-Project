/**
 * Approval workflow workspaces for the preview roles (UI prototype only).
 *
 * The three roles map onto the intended sequence:
 *   Applicant submits → HOD reviews → Dean gives final approval →
 *   Application eligible for admission processing → VC signs the admission letter.
 * All actions are mock/UI state — no real approval processing, notifications or
 * digital signatures; each workspace prepares the same shapes for the backend.
 */
'use client'

import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileSignature,
  FileText,
  GraduationCap,
  PenLine,
  RotateCcw,
  Search,
  Stamp,
  X,
  XCircle,
} from 'lucide-react'

import { Badge, Pagination, useTablePagination } from '@/components/shared'
import {
  admissionLetters,
  deanFaculty,
  hodDepartment,
  workflowApplications,
  workflowStatusTone,
  type ApprovalEvent,
  type AdmissionLetter,
  type WorkflowApplication,
  type WorkflowStatus,
} from '@/lib/mock-data'

type PageSetter = (page: string) => void
const initials = (name: string) => name.split(' ').map((part) => part[0]).join('').toUpperCase().slice(0, 2)

/* ------------------------------------------------------------------ */
/* Shared workflow representation                                       */
/* ------------------------------------------------------------------ */

const PATH_STEPS = [
  'Application submitted',
  'HOD review',
  'Dean final approval',
  'Admission processing',
  'VC signature',
] as const

/** Which workflow steps are complete for a given status (mock statuses only). */
function resolvedSteps(status: string): { done: number; current: number } {
  switch (status) {
    case 'Submitted':
    case 'Pending HOD Approval':
      return { done: status === 'Pending HOD Approval' ? 1 : 0, current: 1 }
    case 'Pending Dean Approval':
      return { done: 2, current: 2 }
    case 'Approved':
    case 'Admitted':
      return { done: 3, current: 3 }
    case 'Pending VC Signature':
      return { done: 4, current: 4 }
    case 'Signed':
      return { done: 5, current: -1 }
    default:
      return { done: 0, current: -1 }
  }
}

function WorkflowPath({ status }: { status: string }) {
  const { done, current } = resolvedSteps(status)
  const halted = status === 'Rejected' || status === 'Returned for Correction'
  return (
    <div className="timeline">
      {PATH_STEPS.map((step, i) => {
        const complete = i < done
        const isCurrent = i === current
        const skipped = halted && i > 0 && ['Dean final approval', 'Admission processing', 'VC signature'].includes(step)
        return (
          <div className={`timeline-item ${complete ? 'done' : ''}`} key={step}>
            <span>{complete ? <Check /> : isCurrent ? <ClipboardCheck /> : <AlertTriangle className={skipped ? 'skipped' : ''} />}</span>
            <div>
              <strong>{step}</strong>
              <small>{complete ? 'Complete' : isCurrent ? 'Current stage' : halted && i > 0 && skipped ? 'Not reached' : 'Pending'}</small>
              <p>{skipped ? 'This stage will not be reached for this application.' : isCurrent ? 'Waiting for the reviewer above to act.' : complete ? `Completed at the ${step.toLowerCase()} stage.` : `Becomes available after the preceding stage is complete.`}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function HistoryList({ events }: { events: ApprovalEvent[] }) {
  return (
    <div className="timeline">
      {events.map((event, i) => (
        <div className={`timeline-item ${i === events.length - 1 ? 'done' : ''}`} key={`${event.stage}-${i}`}>
          <span>{event.action === 'Rejected' ? <XCircle /> : event.action === 'Returned' ? <RotateCcw /> : event.action === 'Signed' ? <FileSignature /> : <Check />}</span>
          <div>
            <strong>{event.stage} · {event.action}</strong>
            <small>{event.reviewer} · {event.date}</small>
            {event.comment && <p>{event.comment}</p>}
          </div>
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Shared application table (HOD + Dean views)                          */
/* ------------------------------------------------------------------ */

export function ApplicationTable({ rows, onOpen, emptyLabel }: { rows: WorkflowApplication[]; onOpen: (app: WorkflowApplication) => void; emptyLabel: string }) {
  const paging = useTablePagination(rows.length)
  const visible = paging.slice(rows)
  return (
    <>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Application</th><th>Applicant</th><th>Program</th><th>Intake</th><th>Fee</th><th>Status</th><th className="actions-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && <tr><td colSpan={7} className="table-empty">{emptyLabel}</td></tr>}
            {visible.map((app) => (
              <tr key={app.no}>
                <td><strong>{app.no}</strong><span className="cell-sub">{app.submitted}</span></td>
                <td><div className="person-cell"><div className="avatar applicant">{initials(app.name)}</div><div><strong>{app.name}</strong><span>{app.gender}</span></div></div></td>
                <td>{app.program}</td>
                <td>{app.intake}<span className="cell-sub">{app.year}</span></td>
                <td><Badge tone={app.fee === 'Paid' ? 'green' : 'amber'}>{app.fee}</Badge></td>
                <td><Badge tone={workflowStatusTone(app.status)}>{app.status}</Badge></td>
                <td className="actions-col"><button className="row-action" title="Review application" aria-label="Review application" onClick={() => onOpen(app)}><Eye /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination total={rows.length} current={paging.currentPage} totalPages={paging.totalPages} pageSize={paging.pageSize} onPage={paging.setPageNum} onPageSize={paging.setPageSize} unit="applications" />
    </>
  )
}

export function useAppFilter(apps: WorkflowApplication[]) {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const filtered = useMemo(
    () => apps.filter((a) => (a.name + a.no + a.program).toLowerCase().includes(query.toLowerCase()) && (statusFilter === 'All statuses' || a.status === statusFilter)),
    [apps, query, statusFilter],
  )
  return { query, setQuery, statusFilter, setStatusFilter, filtered }
}

export function Toolbar({ placeholder, query, setQuery, statusFilter, setStatusFilter }: { placeholder: string; query: string; setQuery: (v: string) => void; statusFilter: string; setStatusFilter: (v: string) => void }) {
  return (
    <div className="toolbar">
      <div className="search">
        <Search />
        <input placeholder={placeholder} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by workflow status">
        <option>All statuses</option>
        <option>Pending HOD Approval</option>
        <option>Pending Dean Approval</option>
        <option>Approved</option>
        <option>Rejected</option>
        <option>Returned for Correction</option>
        <option>Admitted</option>
        <option>Pending VC Signature</option>
        <option>Signed</option>
      </select>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* HOD workspace                                                        */
/* ------------------------------------------------------------------ */

export function HodWorkspace({ userName }: { setPage: PageSetter; userName: string }) {
  const [apps, setApps] = useState<WorkflowApplication[]>(() => workflowApplications.map((a) => ({ ...a, history: [...a.history] })))
  const [open, setOpen] = useState<string | null>(null)
  const [banner, setBanner] = useState<string | null>(null)
  const { query, setQuery, statusFilter, setStatusFilter, filtered } = useAppFilter(apps)

  const deptApps = useMemo(() => apps.filter((a) => a.department === hodDepartment), [apps])
  const awaiting = deptApps.filter((a) => a.status === 'Pending HOD Approval')
  const inDeanStage = deptApps.filter((a) => a.status === 'Pending Dean Approval')
  const reviewed = deptApps.filter((a) => a.status === 'Approved' || a.status === 'Rejected' || a.status === 'Returned for Correction')

  const act = (app: WorkflowApplication, action: 'Approved' | 'Rejected' | 'Returned', comment?: string) => {
    setApps((list) => list.map((a) => (
      a.no === app.no
        ? {
            ...a,
            status: (action === 'Approved' ? 'Pending Dean Approval' : action === 'Rejected' ? 'Rejected' : 'Returned for Correction') as WorkflowStatus,
            history: [...a.history, { stage: 'HOD', action, reviewer: userName || 'Prof. James Mwangi', date: 'Just now', comment }],
          }
        : a
    )))
    setOpen(null)
    setBanner(action === 'Rejected' ? `${app.name}'s application was rejected and the decision is recorded (UI demo).` : action === 'Returned' ? `${app.name}'s application was returned to the applicant for correction (UI demo).` : `${app.name}'s application was approved and sent to the Dean for final approval (UI demo).`)
    window.setTimeout(() => setBanner(null), 4500)
  }

  const active = apps.find((a) => a.no === open) ?? null

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">{hodDepartment} · Approval workflow · Stage 1 of 3</p>
          <h2>HOD review</h2>
          <p className="muted">First-level review of applications: personal, parent/guardian, program and fee checks before Dean approval.</p>
        </div>
        <Badge tone="amber">{awaiting.length} awaiting review</Badge>
      </div>

      {banner && <div className="success-banner inline-banner"><Check /> {banner}</div>}

      <div className="stat-grid stat-grid-4">
        <div className="stat-card amber"><div className="stat-top"><span>Awaiting HOD review</span><ClipboardCheck /></div><strong>{awaiting.length}</strong><div className="stat-note">in {hodDepartment}</div></div>
        <div className="stat-card purple"><div className="stat-top"><span>At Dean stage</span><PenLine /></div><strong>{inDeanStage.length}</strong><div className="stat-note">pending Dean approval</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Reviewed</span><CheckCircle2 /></div><strong>{reviewed.length}</strong><div className="stat-note">decisions recorded</div></div>
        <div className="stat-card red"><div className="stat-top"><span>Rejected / Returned</span><XCircle /></div><strong>{deptApps.filter((a) => a.status === 'Rejected' || a.status === 'Returned for Correction').length}</strong><div className="stat-note">need attention</div></div>
      </div>

      <section className="panel table-panel full-panel">
        <div className="panel-heading"><div><h3>Departmental review queue</h3><p className="muted">Applications from {hodDepartment}. Approve to send to the Dean; reject or return with a reason.</p></div><Badge tone="neutral">HOD stage only</Badge></div>
        <Toolbar placeholder="Search by name, application no. or program…" query={query} setQuery={setQuery} statusFilter={statusFilter} setStatusFilter={setStatusFilter} />
        <ApplicationTable rows={filtered} onOpen={(a) => setOpen(a.no)} emptyLabel="No applications match your search or filters." />
      </section>

      {active && (
        <ReviewDetailModal
          app={active}
          stage="HOD"
          onClose={() => setOpen(null)}
          onAct={act}
        />
      )}
    </>
  )
}


/* ------------------------------------------------------------------ */
/* Dean workspace                                                       */
/* ------------------------------------------------------------------ */

export function DeanWorkspace({ userName }: { setPage: PageSetter; userName: string }) {
  const [apps, setApps] = useState<WorkflowApplication[]>(() => workflowApplications.map((a) => ({ ...a, history: [...a.history] })))
  const [open, setOpen] = useState<string | null>(null)
  const [banner, setBanner] = useState<string | null>(null)
  const { query, setQuery, statusFilter, setStatusFilter, filtered } = useAppFilter(apps)

  const facultyApps = useMemo(() => apps.filter((a) => a.faculty === deanFaculty), [apps])
  const awaiting = facultyApps.filter((a) => a.status === 'Pending Dean Approval')
  const approved = facultyApps.filter((a) => a.status === 'Approved' || a.status === 'Admitted')
  const decided = facultyApps.filter((a) => a.status === 'Rejected' || a.status === 'Returned for Correction')

  const act = (app: WorkflowApplication, action: 'Approved' | 'Rejected' | 'Returned', comment?: string) => {
    setApps((list) => list.map((a) => (
      a.no === app.no
        ? {
            ...a,
            status: (action === 'Approved' ? 'Approved' : action === 'Rejected' ? 'Rejected' : 'Returned for Correction') as WorkflowStatus,
            history: [...a.history, { stage: 'Dean', action, reviewer: userName || 'Prof. Robert Kimathi', date: 'Just now', comment }],
          }
        : a
    )))
    setOpen(null)
    setBanner(action === 'Approved' ? `${app.name}'s application received final approval. It is now eligible for conversion into a student record and admission-letter preparation (UI demo).` : action === 'Rejected' ? `${app.name}'s application was rejected (UI demo).` : `${app.name}'s application was returned to the applicant for correction (UI demo).`)
    window.setTimeout(() => setBanner(null), 4500)
  }

  const active = apps.find((a) => a.no === open) ?? null

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">{deanFaculty} · Approval workflow · Stage 2 of 3</p>
          <h2>Dean approval</h2>
          <p className="muted">Final approval after HOD review. Approved applications become eligible for admission processing and admission-letter preparation.</p>
        </div>
        <Badge tone="amber">{awaiting.length} awaiting final approval</Badge>
      </div>

      {banner && <div className="success-banner inline-banner"><Check /> {banner}</div>}

      <div className="stat-grid stat-grid-4">
        <div className="stat-card amber"><div className="stat-top"><span>Awaiting Dean approval</span><ClipboardCheck /></div><strong>{awaiting.length}</strong><div className="stat-note">HOD review complete</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Finally approved</span><GraduationCap /></div><strong>{approved.length}</strong><div className="stat-note">eligible for admission</div></div>
        <div className="stat-card red"><div className="stat-top"><span>Rejected</span><Ban /></div><strong>{decided.filter((a) => a.status === 'Rejected').length}</strong><div className="stat-note">final decisions</div></div>
        <div className="stat-card purple"><div className="stat-top"><span>Returned</span><RotateCcw /></div><strong>{decided.filter((a) => a.status === 'Returned for Correction').length}</strong><div className="stat-note">back with applicants</div></div>
      </div>

      <section className="panel table-panel full-panel">
        <div className="panel-heading"><div><h3>Faculty approval queue</h3><p className="muted">Applications within {deanFaculty}. Only applications approved at the HOD stage reach this queue.</p></div><Badge tone="neutral">Dean stage only</Badge></div>
        <Toolbar placeholder="Search by name, application no. or program…" query={query} setQuery={setQuery} statusFilter={statusFilter} setStatusFilter={setStatusFilter} />
        <ApplicationTable rows={filtered} onOpen={(a) => setOpen(a.no)} emptyLabel="No applications match your search or filters." />
      </section>

      {active && (
        <ReviewDetailModal
          app={active}
          stage="Dean"
          onClose={() => setOpen(null)}
          onAct={act}
        />
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Shared HOD / Dean application detail modal                           */
/* ------------------------------------------------------------------ */

type ReviewAction = 'idle' | 'approve' | 'reject' | 'return'

export function ReviewDetailModal({ app, stage, onClose, onAct }: {
  app: WorkflowApplication
  stage: 'HOD' | 'Dean'
  onClose: () => void
  onAct: (app: WorkflowApplication, action: 'Approved' | 'Rejected' | 'Returned', comment?: string) => void
}) {
  const [action, setAction] = useState<ReviewAction>('idle')
  const [comment, setComment] = useState('')
  const [error, setError] = useState<string | null>(null)

  const canAct = stage === 'HOD' ? app.status === 'Pending HOD Approval' : app.status === 'Pending Dean Approval'
  const stageLabel = stage === 'HOD' ? 'HOD decision' : 'Dean final decision'

  const submitApprove = () => {
    if (window.confirm(stage === 'HOD' ? `Approve ${app.name}'s application and send it to the Dean for final approval?` : `Give final approval to ${app.name}'s application?`)) onAct(app, 'Approved')
  }

  const submitWithComment = (kind: 'Rejected' | 'Returned') => {
    if (!comment.trim()) {
      setError(kind === 'Rejected' ? 'A reason is required before rejecting this application.' : 'Add a comment describing what the applicant must correct.')
      return
    }
    if (kind === 'Rejected' && !window.confirm(`Reject ${app.name}'s application? This records a final rejection decision.`)) return
    if (kind === 'Returned' && !window.confirm(`Return ${app.name}'s application to the applicant for correction?`)) return
    onAct(app, kind, comment.trim())
  }

  const hodDecision = app.history.filter((e) => e.stage === 'HOD' && e.action !== 'Submitted').at(-1)

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card wide flow-modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close"><X /></button>
        <h2>Application review · {stage}</h2>
        <p><strong>{app.no}</strong> · {app.name} · {app.program} · {app.intake} intake {app.year}</p>

        <div className="detail-list">
          <div><span>Status</span><Badge tone={workflowStatusTone(app.status)}>{app.status}</Badge></div>
          <div><span>Application fee</span><Badge tone={app.fee === 'Paid' ? 'green' : 'amber'}>{app.fee}</Badge></div>
        </div>
        {stage === 'Dean' && canAct && (
          <div className="status-banner pending">
            <PenLine />
            <div><strong>HOD decision</strong><p>{hodDecision ? `${hodDecision.reviewer} · ${hodDecision.date} · ${hodDecision.action}` : 'No HOD decision recorded.'}{hodDecision?.comment ? ` — “${hodDecision.comment}”` : ''}</p></div>
          </div>
        )}

        <WorkflowPath status={app.status} />

        <div className="detail-grid">
          <section className="panel">
            <div className="panel-heading"><h3>Personal details</h3></div>
            <div className="detail-list">
              <div><span>Full name</span><strong>{app.name}</strong></div>
              <div><span>Gender</span><strong>{app.gender}</strong></div>
              <div><span>Date of birth</span><strong>{app.applicant.dob}</strong></div>
              <div><span>Nationality</span><strong>{app.applicant.nationality}</strong></div>
              <div><span>National ID / Passport</span><strong>{app.applicant.idNumber}</strong></div>
              <div><span>Email address</span><strong>{app.applicant.email}</strong></div>
              <div><span>Phone number</span><strong>{app.applicant.phone}</strong></div>
              <div><span>Physical address</span><strong>{app.applicant.address}</strong></div>
            </div>
          </section>
          <section className="panel">
            <div className="panel-heading"><h3>Parent / guardian details</h3></div>
            <div className="detail-list">
              <div><span>Full name</span><strong>{app.parent.name}</strong></div>
              <div><span>Relationship</span><strong>{app.parent.relation}</strong></div>
              <div><span>Phone number</span><strong>{app.parent.phone}</strong></div>
              <div><span>Email address</span><strong>{app.parent.email}</strong></div>
            </div>
            <div className="panel-heading" style={{ marginTop: 18 }}><h3>Program selection</h3></div>
            <div className="detail-list">
              <div><span>Program</span><strong>{app.program}</strong></div>
              <div><span>Intake</span><strong>{app.intake}</strong></div>
              <div><span>Academic year</span><strong>{app.year}</strong></div>
              <div><span>Fee status</span><strong>{app.fee}</strong></div>
            </div>
          </section>
        </div>

        <section className="panel">
          <div className="panel-heading"><h3>Approval history</h3><Badge tone="neutral">{app.history.length} event{app.history.length === 1 ? '' : 's'}</Badge></div>
          <HistoryList events={app.history} />
        </section>

        {canAct && (
          <>
            <div className="workflow-actions">
              <button className="button outline" onClick={() => { setAction('return'); setError(null); setComment('') }}><RotateCcw /> Return for correction</button>
              <button className="button danger" onClick={() => { setAction('reject'); setError(null); setComment('') }}><XCircle /> Reject</button>
              <button className="button primary" onClick={submitApprove}><Check /> {stage === 'HOD' ? 'Approve & send to Dean' : 'Give final approval'}</button>
            </div>

            {(action === 'reject' || action === 'return') && (
              <div className="form-grid" style={{ marginTop: 12 }}>
                <label className="wide">
                  {action === 'reject' ? 'Reason / comment *' : 'Comments for the applicant *'}
                  <textarea
                    rows={3}
                    value={comment}
                    onChange={(e) => { setComment(e.target.value); if (error) setError(null) }}
                    placeholder={action === 'reject' ? 'State why this application is rejected…' : 'Describe what the applicant must correct before resubmitting…'}
                  />
                  {error && <span className="field-error">{error}</span>}
                </label>
                <div className="form-actions">
                  <button className="button outline" onClick={() => { setAction('idle'); setError(null); setComment('') }}>Cancel</button>
                  <button className={`button ${action === 'reject' ? 'danger' : 'primary'}`} onClick={() => submitWithComment(action === 'reject' ? 'Rejected' : 'Returned')}>
                    {action === 'reject' ? 'Confirm rejection' : 'Send for correction'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {!canAct && (
          <div className="status-banner pending">
            <ClipboardCheck />
            <div><strong>No {stageLabel.toLowerCase()} action available</strong><p>{stage === 'HOD' ? 'This application is not awaiting HOD review. HOD actions are only available at the “Pending HOD Approval” stage.' : 'This application is not awaiting Dean approval yet. It must pass the HOD review stage first.'} Dean final approval or VC signing are outside the HOD workspace.</p></div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* VC workspace                                                         */
/* ------------------------------------------------------------------ */

export function VcWorkspace({ userName }: { setPage: PageSetter; userName: string }) {
  const [letters, setLetters] = useState<AdmissionLetter[]>(() => admissionLetters.map((l) => ({ ...l })))
  const [open, setOpen] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [banner, setBanner] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  const matching = useMemo(() => letters.filter((l) => (l.applicant + l.ref + l.admissionNo + l.program).toLowerCase().includes(query.toLowerCase())), [letters, query])
  const pendingSig = matching.filter((l) => l.status === 'Pending VC Signature')
  const signed = matching.filter((l) => l.status === 'Signed')

  // Admission statistics come from the application workflow, not the letters.
  const totalApplications = workflowApplications.length
  const approvedApplications = workflowApplications.filter((a) => a.status === 'Approved').length
  const admittedStudents = workflowApplications.filter((a) => a.status === 'Admitted' || a.status === 'Pending VC Signature' || a.status === 'Signed').length

  const sign = (letter: AdmissionLetter) => {
    setLetters((list) => list.map((l) => (l.ref === letter.ref ? { ...l, status: 'Signed', signedDate: 'Just now', signatory: userName || 'Prof. Susan Mwikali' } : l)))
    setOpen(null)
    setConfirming(false)
    setBanner(`Admission letter ${letter.ref} for ${letter.applicant} was signed (UI demo). The signed letter now appears under previously signed letters.`)
    window.setTimeout(() => setBanner(null), 4500)
  }

  const active = letters.find((l) => l.ref === open) ?? null

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Vice-Chancellor&apos;s Office · Approval workflow · Stage 3 of 3</p>
          <h2>VC signatures</h2>
          <p className="muted">Admission overview and admission letters awaiting the Vice-Chancellor&apos;s signature.</p>
        </div>
        <Badge tone="amber">{pendingSig.length} awaiting signature</Badge>
      </div>

      {banner && <div className="success-banner inline-banner"><Check /> {banner}</div>}

      <div className="stat-grid">
        <div className="stat-card green"><div className="stat-top"><span>Total applications</span><FileText /></div><strong>{totalApplications}</strong><div className="stat-note">across all workspaces</div></div>
        <div className="stat-card blue"><div className="stat-top"><span>Approved applications</span><CheckCircle2 /></div><strong>{approvedApplications}</strong><div className="stat-note">final approval granted</div></div>
        <div className="stat-card purple"><div className="stat-top"><span>Admitted students</span><GraduationCap /></div><strong>{admittedStudents}</strong><div className="stat-note">admitted or being admitted</div></div>
        <div className="stat-card amber"><div className="stat-top"><span>Letters awaiting signature</span><FileSignature /></div><strong>{letters.filter((l) => l.status === 'Pending VC Signature').length}</strong><div className="stat-note">action required</div></div>
        <div className="stat-card red"><div className="stat-top"><span>Signed letters</span><Stamp /></div><strong>{letters.filter((l) => l.status === 'Signed').length}</strong><div className="stat-note">issued this intake</div></div>
      </div>

      <section className="panel">
        <div className="panel-heading"><div><h3>Admission letters awaiting signature</h3><p className="muted">Prepared letters, ready for preview and signature.</p></div><Badge tone="amber">{pendingSig.length}</Badge></div>
        <div className="activity-feed">
          {pendingSig.length === 0 && <p className="muted" style={{ padding: '0 20px 16px' }}>No letters are awaiting your signature. New letters appear here after final approval and letter preparation.</p>}
          {pendingSig.map((letter) => (
            <div className="approval-row" key={letter.ref}>
              <div className="avatar applicant">{initials(letter.applicant)}</div>
              <div><strong>{letter.applicant} · {letter.ref}</strong><span>{letter.program} · {letter.intake} intake · {letter.academicYear} · Admission no. {letter.admissionNo}</span></div>
              <button className="view-button" onClick={() => setOpen(letter.ref)}><Eye /> Preview</button>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading"><div><h3>Admissions overview</h3><p className="muted">Applications by current workflow status</p></div></div>
        <div className="status-summary">
          {(['Pending HOD Approval', 'Pending Dean Approval', 'Approved', 'Rejected', 'Returned for Correction'] as const).map((status) => (
            <div key={status}><Badge tone={workflowStatusTone(status)}>{status}</Badge><strong>{workflowApplications.filter((a) => a.status === status).length}</strong><span>applications</span></div>
          ))}
          <div><Badge tone="amber">Pending VC Signature</Badge><strong>{workflowApplications.filter((a) => a.status === 'Pending VC Signature').length}</strong><span>awaiting your signature</span></div>
          <div><Badge tone="green">Signed</Badge><strong>{workflowApplications.filter((a) => a.status === 'Signed').length}</strong><span>completed admissions</span></div>
        </div>
      </section>

      <section className="panel full-panel">
        <div className="panel-heading"><div><h3>Previously signed admission letters</h3><p className="muted">Letters already signed by the Vice-Chancellor.</p></div><Badge tone="green">{signed.length} signed</Badge></div>
        <div className="toolbar" style={{ padding: '0 20px 12px' }}>
          <div className="search">
            <Search />
            <input placeholder="Search by applicant, letter ref or admission no…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Letter</th><th>Applicant</th><th>Program</th><th>Admission no.</th><th>Signed</th><th>Status</th></tr></thead>
            <tbody>
              {signed.length === 0 && <tr><td colSpan={6} className="table-empty">No signed letters yet. Sign a pending letter first.</td></tr>}
              {signed.map((letter) => (
                <tr key={letter.ref}>
                  <td><strong>{letter.ref}</strong><span className="cell-sub">{letter.applicationNo}</span></td>
                  <td><div className="person-cell"><div className="avatar applicant">{initials(letter.applicant)}</div><div><strong>{letter.applicant}</strong><span>{letter.program}</span></div></div></td>
                  <td>{letter.program}</td>
                  <td>{letter.admissionNo}</td>
                  <td>{letter.signedDate}<span className="cell-sub">{letter.signatory}</span></td>
                  <td><Badge tone="green">Signed</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {active && (
        <div className="modal-backdrop" onClick={() => setOpen(null)} role="dialog" aria-modal="true">
          <div className="modal-card wide letter-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setOpen(null)} aria-label="Close"><X /></button>
            <h2>Admission letter preview</h2>
            <p><strong>{active.ref}</strong> · Application {active.applicationNo}</p>
            <div className="detail-list">
              <div><span>Applicant name</span><strong>{active.applicant}</strong></div>
              <div><span>Admission Number</span><strong>{active.admissionNo}</strong></div>
              <div><span>Program</span><strong>{active.program}</strong></div>
              <div><span>Faculty</span><strong>{active.faculty}</strong></div>
              <div><span>Intake</span><strong>{active.intake} · {active.academicYear}</strong></div>
              <div><span>Reporting date</span><strong>{active.reportingDate}</strong></div>
            </div>
            <section className="panel" style={{ margin: '12px 0' }}>
              <div className="panel-heading"><h3>Fee structure</h3></div>
              <div className="detail-list"><div><span>Fees payable</span><strong>{active.feeStructure}</strong></div></div>
            </section>
            {active.status === 'Signed' ? (
              <div className="status-banner approved">
                <Stamp />
                <div><strong>Signed</strong><p>By {active.signatory} on {active.signedDate}. No further signature action is available for this letter.</p></div>
              </div>
            ) : confirming ? (
              <>
                <div className="status-banner pending">
                  <AlertTriangle />
                  <div><strong>Confirm signature</strong><p>Signing is recorded against your account. Review the letter details above before confirming.</p></div>
                </div>
                <div className="status-actions">
                  <button className="button outline" onClick={() => setConfirming(false)}>Cancel</button>
                  <button className="button primary" onClick={() => sign(active)}><FileSignature /> Confirm & sign</button>
                </div>
              </>
            ) : (
              <div className="status-actions">
                <button className="button outline" onClick={() => setOpen(null)}>Close</button>
                <button className="button primary" onClick={() => setConfirming(true)}><FileSignature /> Sign admission letter</button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
