/**
 * Approval workflow workspaces.
 *
 * The sequence is the one AL enforces:
 *   Applicant submits → HOD reviews (ApproveAsHOD/RejectAsHOD) →
 *   Dean gives final approval (ApproveAsDean/RejectAsDean) → student created →
 *   VC signs the admission letter (AL reports 50156–50160 are not web services, so
 *   that last stage is still UI-only).
 *
 * HOD and Dean read AL API page 50187 and write through codeunit 50122. Neither
 * stage keeps a decision locally: after the action the list is re-read, so the
 * screen shows what Business Central stored. AL has no "return for correction"
 * operation, so that action is not offered.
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
  workflowApplications,
  workflowStatusTone,
  type ApprovalEvent,
  type AdmissionLetter,
  type WorkflowApplication,
} from '@/lib/mock-data'
import { apiErrorMessage } from '@/lib/api/client'
import { api, type Application } from '@/lib/api/endpoints'
import { useApi } from '@/lib/api/hooks'

type PageSetter = (page: string) => void
const initials = (name: string) => name.split(' ').map((part) => part[0]).join('').toUpperCase().slice(0, 2)

/**
 * AL status → workspace status. AL owns the vocabulary (enum "CHU Application
 * Status" 50101); this is only the wording the queue labels use.
 *
 * Fields Business Central does not hold (department, faculty, intake, parent
 * guardian, address) are left empty rather than filled with a plausible guess —
 * an empty cell is honest, an invented name is not.
 */
const WORKFLOW_STATUS = {
  Draft: 'Draft',
  Submitted: 'Pending HOD Approval',
  'HOD Approved': 'Pending Dean Approval',
  Approved: 'Approved',
  Rejected: 'Rejected',
} as const

function applicantName(a: Application): string {
  return [a.firstName, a.middleName, a.lastName].filter(Boolean).join(' ')
}

function toWorkflowApplication(a: Application): WorkflowApplication {
  const history: ApprovalEvent[] = []
  if (a.applicationDate) {
    history.push({ stage: 'Applicant', action: 'Submitted', reviewer: applicantName(a), date: a.applicationDate })
  }
  if (a.hodApprovedBy) {
    history.push({
      stage: 'HOD', action: 'Approved', reviewer: a.hodApprovedBy,
      date: a.hodApprovalDate ?? '', comment: a.hodComments ?? undefined,
    })
  }
  if (a.deanApprovedBy) {
    history.push({
      stage: 'Dean', action: 'Approved', reviewer: a.deanApprovedBy,
      date: a.deanApprovalDate ?? '', comment: a.deanComments ?? undefined,
    })
  }
  if (a.rejectedBy) {
    history.push({
      stage: a.hodApprovedBy ? 'Dean' : 'HOD', action: 'Rejected', reviewer: a.rejectedBy,
      date: a.rejectionDate ?? '', comment: a.rejectionReason ?? undefined,
    })
  }

  return {
    no: a.applicationNo,
    name: applicantName(a) || a.applicationNo,
    gender: a.gender ?? '',
    program: a.programmeCode ?? '',
    department: '',
    faculty: '',
    intake: '',
    year: a.academicYearCode ?? '',
    submitted: a.applicationDate ?? '',
    fee: a.applicationFeeStatus === 'Paid' ? 'Paid' : 'Pending',
    status: WORKFLOW_STATUS[(a.status ?? 'Draft') as keyof typeof WORKFLOW_STATUS] ?? 'Draft',
    applicant: {
      dob: a.dateOfBirth ?? '',
      nationality: '',
      idNumber: a.nationalIdNo ?? a.passportNo ?? '',
      email: a.email ?? '',
      phone: a.phoneNo ?? '',
      address: '',
    },
    parent: { name: '', relation: '', phone: '', email: '' },
    history,
  }
}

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

const PATH_OWNERS = [
  'Admissions Officer',
  'Head of Department',
  'Dean',
  'Admissions Officer + Business Central',
  'Vice-Chancellor',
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
        const owner = PATH_OWNERS[i]
        return (
          <div className={`timeline-item ${complete ? 'done' : ''}`} key={step}>
            <span>{complete ? <Check /> : isCurrent ? <ClipboardCheck /> : <AlertTriangle className={skipped ? 'skipped' : ''} />}</span>
            <div>
              <strong>{step}</strong>
              <small>{complete ? 'Complete' : isCurrent ? 'Current stage' : halted && i > 0 && skipped ? 'Not reached' : 'Pending'}</small>
              <p>{skipped ? 'This stage will not be reached for this application.' : isCurrent ? `Waiting for ${owner} to act.` : complete ? `Completed by ${owner}.` : `Becomes available after the preceding stage is complete. Responsible: ${owner}.`}</p>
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
  // AL API page 50187 for the queue; codeunit 50122 (`ApproveAsHOD`/`RejectAsHOD`)
  // for the decision. The list is re-read after every action, so what is shown is
  // what Business Central stored — including a refusal, which is surfaced as-is.
  const { status, data, error, reload } = useApi(() => api.applications.list({ top: 100 }), [])
  const apps = useMemo(() => (data?.items ?? []).map(toWorkflowApplication), [data])
  const [open, setOpen] = useState<string | null>(null)
  const [banner, setBanner] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const { query, setQuery, statusFilter, setStatusFilter, filtered } = useAppFilter(apps)

  const awaiting = apps.filter((a) => a.status === 'Pending HOD Approval')
  const inDeanStage = apps.filter((a) => a.status === 'Pending Dean Approval')
  const reviewed = apps.filter((a) => a.status === 'Approved' || a.status === 'Rejected')

  const act = async (app: WorkflowApplication, action: 'Approved' | 'Rejected', comment?: string) => {
    setFailure(null)
    try {
      await api.applications.hodDecision({
        applicationNo: app.no,
        decision: action === 'Approved' ? 'approve' : 'reject',
        comments: comment,
      })
      setOpen(null)
      setBanner(action === 'Rejected'
        ? `${app.name}'s application was rejected and the decision is recorded in Business Central.`
        : `${app.name}'s application passed HOD review and is now awaiting the Dean's final approval.`)
      window.setTimeout(() => setBanner(null), 6000)
      reload()
    } catch (err) {
      // AL's own refusal (wrong stage, already decided, concurrent edit) is the
      // useful message here; nothing is assumed and the record is not redrawn locally.
      setFailure(apiErrorMessage(err))
    }
  }

  const active = apps.find((a) => a.no === open) ?? null

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Approval workflow · Stage 1 of 3</p>
          <h2>HOD review</h2>
          <p className="muted">First-level review of submitted applications before they reach the Dean. Decisions are recorded in Business Central.</p>
        </div>
        <Badge tone="amber">{awaiting.length} awaiting review</Badge>
      </div>

      {banner && <div className="success-banner inline-banner"><Check /> {banner}</div>}
      {failure && <div className="form-error-banner" role="alert">{failure}</div>}
      {status === 'error' && (
        <div className="form-error-banner" role="alert">{apiErrorMessage(error)} <button className="link-button" onClick={reload}>Retry</button></div>
      )}

      <div className="stat-grid stat-grid-4">
        <div className="stat-card amber"><div className="stat-top"><span>Awaiting HOD review</span><ClipboardCheck /></div><strong>{awaiting.length}</strong><div className="stat-note">submitted applications</div></div>
        <div className="stat-card purple"><div className="stat-top"><span>At Dean stage</span><PenLine /></div><strong>{inDeanStage.length}</strong><div className="stat-note">pending Dean approval</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Reviewed</span><CheckCircle2 /></div><strong>{reviewed.length}</strong><div className="stat-note">decisions recorded</div></div>
        <div className="stat-card red"><div className="stat-top"><span>Rejected</span><XCircle /></div><strong>{apps.filter((a) => a.status === 'Rejected').length}</strong><div className="stat-note">closed</div></div>
      </div>

      <section className="panel table-panel full-panel">
        <div className="panel-heading"><div><h3>Review queue</h3><p className="muted">Submitted applications. Approve to send one to the Dean; a rejection requires a reason.</p></div><Badge tone="neutral">AL: Submitted only</Badge></div>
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
  // Same contract as the HOD queue: read page 50187, decide through 50122
  // (`ApproveAsDean`/`RejectAsDean`). Dean approval is the call that CREATES the
  // student record, so the admission number AL returns is shown when available.
  const { status, data, error, reload } = useApi(() => api.applications.list({ top: 100 }), [])
  const apps = useMemo(() => (data?.items ?? []).map(toWorkflowApplication), [data])
  const [open, setOpen] = useState<string | null>(null)
  const [banner, setBanner] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const { query, setQuery, statusFilter, setStatusFilter, filtered } = useAppFilter(apps)

  const awaiting = apps.filter((a) => a.status === 'Pending Dean Approval')
  const approved = apps.filter((a) => a.status === 'Approved')
  const decided = apps.filter((a) => a.status === 'Rejected')

  const act = async (app: WorkflowApplication, action: 'Approved' | 'Rejected', comment?: string) => {
    setFailure(null)
    try {
      const result = await api.applications.deanDecision({
        applicationNo: app.no,
        decision: action === 'Approved' ? 'approve' : 'reject',
        comments: comment,
      })
      setOpen(null)
      setBanner(action === 'Rejected'
        ? `${app.name}'s application was rejected and the decision is recorded in Business Central.`
        : result?.studentNo
          ? `${app.name}'s application was approved and admitted as student ${result.studentNo}.`
          : `${app.name}'s application received final approval. The student record was created; reload the student list to see the admission number.`)
      window.setTimeout(() => setBanner(null), 8000)
      reload()
    } catch (err) {
      setFailure(apiErrorMessage(err))
    }
  }

  const active = apps.find((a) => a.no === open) ?? null

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Approval workflow · Stage 2 of 3</p>
          <h2>Dean approval</h2>
          <p className="muted">Final approval after HOD review. Approval creates the student record in Business Central.</p>
        </div>
        <Badge tone="amber">{awaiting.length} awaiting final approval</Badge>
      </div>

      {banner && <div className="success-banner inline-banner"><Check /> {banner}</div>}
      {failure && <div className="form-error-banner" role="alert">{failure}</div>}
      {status === 'error' && (
        <div className="form-error-banner" role="alert">{apiErrorMessage(error)} <button className="link-button" onClick={reload}>Retry</button></div>
      )}

      <div className="stat-grid stat-grid-4">
        <div className="stat-card amber"><div className="stat-top"><span>Awaiting Dean approval</span><ClipboardCheck /></div><strong>{awaiting.length}</strong><div className="stat-note">HOD review complete</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Finally approved</span><GraduationCap /></div><strong>{approved.length}</strong><div className="stat-note">eligible for admission</div></div>
        <div className="stat-card red"><div className="stat-top"><span>Rejected</span><Ban /></div><strong>{decided.filter((a) => a.status === 'Rejected').length}</strong><div className="stat-note">final decisions</div></div>
        <div className="stat-card purple"><div className="stat-top"><span>Total applications</span><GraduationCap /></div><strong>{apps.length}</strong><div className="stat-note">in Business Central</div></div>
      </div>

      <section className="panel table-panel full-panel">
        <div className="panel-heading"><div><h3>Final approval queue</h3><p className="muted">Only applications approved at the HOD stage reach this queue. Approval admits the applicant.</p></div><Badge tone="neutral">AL: HOD Approved only</Badge></div>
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

type ReviewAction = 'idle' | 'approve' | 'reject'

export function ReviewDetailModal({ app, stage, onClose, onAct }: {
  app: WorkflowApplication
  stage: 'HOD' | 'Dean'
  onClose: () => void
  onAct: (app: WorkflowApplication, action: 'Approved' | 'Rejected', comment?: string) => Promise<void>
}) {
  const [action, setAction] = useState<ReviewAction>('idle')
  const [comment, setComment] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmation, setConfirmation] = useState<'approve' | 'reject' | null>(null)

  const canAct = stage === 'HOD' ? app.status === 'Pending HOD Approval' : app.status === 'Pending Dean Approval'
  const stageLabel = stage === 'HOD' ? 'HOD decision' : 'Dean final decision'

  const submitApprove = async () => {
    setConfirmation('approve')
  }

  const submitWithComment = async () => {
    if (!comment.trim()) {
      setError('A reason is required before rejecting this application.')
      return
    }
    setConfirmation('reject')
  }

  const completeConfirmation = async () => {
    if (!confirmation) return
    setBusy(true)
    const decision = confirmation === 'approve' ? 'Approved' : 'Rejected'
    setConfirmation(null)
    await onAct(app, decision, decision === 'Rejected' ? comment.trim() : undefined)
    setBusy(false)
  }

  const hodDecision = app.history.filter((e) => e.stage === 'HOD' && e.action !== 'Submitted').at(-1)

  return (
    <>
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
              <button className="button danger" disabled={busy} onClick={() => { setAction('reject'); setError(null); setComment('') }}><XCircle /> Reject</button>
              <button className="button primary" disabled={busy} onClick={submitApprove}>
                <Check /> {busy ? 'Recording…' : stage === 'HOD' ? 'Approve & send to Dean' : 'Give final approval'}
              </button>
            </div>

            {action === 'reject' && (
              <div className="form-grid" style={{ marginTop: 12 }}>
                <label className="wide">
                  Reason / comment *
                  <textarea
                    rows={3}
                    value={comment}
                    onChange={(e) => { setComment(e.target.value); if (error) setError(null) }}
                    placeholder="State why this application is rejected…"
                  />
                  {error && <span className="field-error">{error}</span>}
                </label>
                <div className="form-actions">
                  <button className="button outline" disabled={busy} onClick={() => { setAction('idle'); setError(null); setComment('') }}>Cancel</button>
                  <button className="button danger" disabled={busy} onClick={submitWithComment}>
                    {busy ? 'Recording…' : 'Confirm rejection'}
                  </button>
                </div>
              </div>
            )}

            {confirmation && (
              <div className="confirmation-box approval-confirmation" role="alertdialog" aria-labelledby="approval-confirmation-title">
                <div className={`confirmation-icon ${confirmation === 'approve' ? 'success' : 'danger'}`}>
                  {confirmation === 'approve' ? <CheckCircle2 /> : <AlertTriangle />}
                </div>
                <strong id="approval-confirmation-title">
                  {confirmation === 'approve' ? 'Confirm this approval?' : 'Confirm this rejection?'}
                </strong>
                <p>
                  {confirmation === 'approve'
                    ? stage === 'HOD'
                      ? `This will record your approval for ${app.name} and send the application to the Dean.`
                      : `This will record final approval for ${app.name} and admit the applicant.`
                    : `This will record the rejection for ${app.name} in Business Central.`}
                </p>
                <div className="status-actions">
                  <button className="button outline" onClick={() => setConfirmation(null)} disabled={busy}>Cancel</button>
                  <button className={`button ${confirmation === 'approve' ? 'primary' : 'danger'}`} onClick={() => void completeConfirmation()} disabled={busy}>
                    {busy ? 'Recording…' : confirmation === 'approve' ? 'Yes, approve' : 'Yes, reject'}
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
    </>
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

/**
 * Live VC letter queue. The older VcWorkspace remains available for the demo
 * letter layout, while this queue is the operational view backed by BC.
 */
export function VcLiveWorkspace({ userName }: { userName: string }) {
  const { status, data, error, reload } = useApi(() => api.applications.list({ top: 100 }), [])
  const applications = data?.items ?? []
  const pending = applications.filter((a) => a.admissionLetterIssued && !a.admissionLetterSigned)
  const signed = applications.filter((a) => a.admissionLetterSigned)
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const active = applications.find((a) => a.applicationNo === open) ?? null

  const sign = async (application: Application) => {
    setBusy(true)
    setMessage(null)
    try {
      await api.applications.signAdmissionLetter(application.applicationNo)
      setOpen(null)
      setMessage(`Admission letter signed for ${applicantName(application)} by ${userName}.`)
      reload()
    } catch (err) {
      setMessage(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const downloadLetter = (application: Application) => {
    const name = applicantName(application)
    const text = [
      'CHUKA UNIVERSITY',
      'ADMISSION LETTER',
      '',
      `Applicant: ${name}`,
      `Application No.: ${application.applicationNo}`,
      `Programme: ${application.programmeCode ?? '—'}`,
      `Academic Year: ${application.academicYearCode ?? '—'}`,
      '',
      application.admissionLetterSigned
        ? `Signed by: ${application.admissionLetterSignedBy ?? 'Vice-Chancellor'}`
        : 'Pending Vice-Chancellor signature',
    ].join('\n')
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `admission-letter-${application.applicationNo}.txt`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Vice-Chancellor&apos;s Office · Stage 3 of 3</p><h2>Admission letters</h2><p className="muted">Review letters issued by Admissions, then sign them to complete the admission workflow.</p></div>
        <Badge tone="amber">{pending.length} awaiting signature</Badge>
      </div>
      {message && <div className="success-banner inline-banner" role="status"><Check /> {message}</div>}
      {status === 'error' && <div className="form-error-banner" role="alert">{apiErrorMessage(error)} <button className="link-button" onClick={reload}>Retry</button></div>}
      <div className="stat-grid">
        <div className="stat-card amber"><div className="stat-top"><span>Pending action</span><AlertTriangle /></div><strong>{pending.length}</strong><div className="stat-note">letters awaiting your approval</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Signed letters</span><Stamp /></div><strong>{signed.length}</strong><div className="stat-note">workflow complete</div></div>
        <div className="stat-card purple"><div className="stat-top"><span>Approved applications</span><CheckCircle2 /></div><strong>{applications.filter((a) => a.status === 'Approved').length}</strong><div className="stat-note">in Business Central</div></div>
      </div>
      {pending.length > 0 && <div className="confirmation-box approval-confirmation"><strong>{pending.length} admission {pending.length === 1 ? 'letter requires' : 'letters require'} your action</strong><p>Review the prepared admission letter, then sign it to complete the student admission workflow.</p><button className="button primary" onClick={() => setOpen(pending[0].applicationNo)}><FileSignature /> Review pending letter</button></div>}
      <section className="panel table-panel full-panel">
        <div className="panel-heading"><div><h3>Letters issued by Admissions</h3><p className="muted">Open a letter to view details, download a copy, or sign it.</p></div><Badge tone={pending.length ? 'amber' : 'neutral'}>{pending.length ? `${pending.length} pending action` : 'No pending actions'}</Badge></div>
        <div className="table-scroll"><table><thead><tr><th>Applicant</th><th>Application</th><th>Programme</th><th>Letter status</th><th>Actions</th></tr></thead><tbody>
          {applications.filter((a) => a.admissionLetterIssued).length === 0 && <tr><td colSpan={5} className="table-empty">No admission letters have been issued yet.</td></tr>}
          {applications.filter((a) => a.admissionLetterIssued).map((a) => <tr key={a.applicationNo}><td><strong>{applicantName(a)}</strong></td><td>{a.applicationNo}</td><td>{a.programmeCode ?? '—'}</td><td><Badge tone={a.admissionLetterSigned ? 'green' : 'amber'}>{a.admissionLetterSigned ? 'Signed' : 'Awaiting VC signature'}</Badge></td><td><button className="view-button" onClick={() => setOpen(a.applicationNo)}>View details</button></td></tr>)}
        </tbody></table></div>
      </section>
      {active && <div className="modal-backdrop" onClick={() => setOpen(null)} role="dialog" aria-modal="true"><div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={() => setOpen(null)} aria-label="Close"><X /></button><h2>Admission letter preview</h2><p><strong>{applicantName(active)}</strong> · {active.applicationNo}</p>
        <div className="detail-list"><div><span>Programme</span><strong>{active.programmeCode ?? '—'}</strong></div><div><span>Academic year</span><strong>{active.academicYearCode ?? '—'}</strong></div><div><span>Issued by</span><strong>{active.admissionLetterIssuedBy ?? 'Admissions Officer'}</strong></div><div><span>Issued date</span><strong>{active.admissionLetterIssuedDate ?? '—'}</strong></div><div><span>Signature status</span><Badge tone={active.admissionLetterSigned ? 'green' : 'amber'}>{active.admissionLetterSigned ? 'Signed' : 'Awaiting VC signature'}</Badge></div></div>
        <div className="status-actions"><button className="button outline" onClick={() => downloadLetter(active)}>Download letter</button>{!active.admissionLetterSigned && <button className="button primary" disabled={busy} onClick={() => void sign(active)}><FileSignature /> {busy ? 'Signing…' : 'Sign admission letter'}</button>}</div>
      </div></div>}
    </>
  )
}
