/**
 * Administration · User Management (UI prototype, mock data only).
 * Staff account CRUD plus the pending student registration review queue.
 */
'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  Eye,
  Pencil,
  Plus,
  Power,
  Search,
  SlidersHorizontal,
  UserCircle,
  UserPlus,
  Users,
  X,
} from 'lucide-react'

import { Badge } from '@/components/shared'
import { validateEmail } from '@/lib/auth'
import { seedRegistrations, staffRoles, staffUsers, type StaffUser, type StudentRegistration } from '@/lib/mock-data'

const PAGE_SIZES = [10, 25, 50, 100]

const initials = (name: string) => name.split(' ').map((part) => part[0]).join('').toUpperCase().slice(0, 2)

type Modal = { mode: 'view' | 'edit' | 'add'; user: StaffUser } | { mode: 'view-reg' | 'approve-reg'; reg: StudentRegistration } | null

export function UserManagement() {
  const [tab, setTab] = useState<'users' | 'registrations'>('users')
  const [users, setUsers] = useState<StaffUser[]>(staffUsers)
  const [regs] = useState<StudentRegistration[]>(seedRegistrations)
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('All roles')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [pageNum, setPageNum] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [modal, setModal] = useState<Modal>(null)
  const [banner, setBanner] = useState<string | null>(null)

  const filteredUsers = useMemo(() => users.filter((u) =>
    (u.name + u.email + u.role + u.department + (u.faculty ?? '')).toLowerCase().includes(query.toLowerCase()) &&
    (roleFilter === 'All roles' || u.role === roleFilter) &&
    (statusFilter === 'All statuses' || u.status === statusFilter)
  ), [users, query, roleFilter, statusFilter])

  const filteredRegs = useMemo(() => regs.filter((r) =>
    (r.name + r.email + r.program).toLowerCase().includes(query.toLowerCase()) &&
    (statusFilter === 'All statuses' || r.status === statusFilter)
  ), [regs, query, statusFilter])

  const rows = tab === 'users' ? filteredUsers : filteredRegs
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
  const currentPage = Math.min(Math.max(1, pageNum), totalPages)
  const start = (currentPage - 1) * pageSize
  const visible = rows.slice(start, start + pageSize)
  useEffect(() => { if (pageNum !== currentPage) setPageNum(currentPage) }, [pageNum, currentPage])

  const pendingCount = regs.filter((r) => r.status === 'Pending').length

  const closeModal = () => setModal(null)
  const flash = (message: string) => { setBanner(message); window.setTimeout(() => setBanner(null), 4000) }

  const saveUser = (user: StaffUser) => {
    setUsers((list) => list.some((u) => u.id === user.id)
      ? list.map((u) => (u.id === user.id ? user : u))
      : [{ ...user, id: `U-${String(list.length + 1).padStart(3, '0')}` }, ...list])
    const action = users.some((u) => u.id === user.id) ? 'updated' : 'created'
    setModal(null)
    flash(`${user.name} ${action} successfully (UI demo).`)
  }

  const toggleUserStatus = (user: StaffUser) => {
    const next = user.status === 'Active' ? 'Inactive' : 'Active'
    setUsers((list) => list.map((u) => (u.id === user.id ? { ...u, status: next } : u)))
    flash(next === 'Active' ? `${user.name}'s account was activated (UI demo).` : `${user.name}'s account was deactivated (UI demo).`)
  }

  const reviewReg = (reg: StudentRegistration, status: 'Approved' | 'Rejected') => {
    flash(`${reg.name}'s registration was ${status.toLowerCase()} (UI demo).`)
    setModal(null)
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administration</p>
          <h2>User management</h2>
          <p className="muted">Manage staff accounts and review public student registrations.</p>
        </div>
        <button className="button primary" onClick={() => setModal({ mode: 'add', user: emptyUser() })}><Plus /> Add user</button>
      </div>

      <div className="stat-grid stat-grid-4">
        <div className="stat-card blue"><div className="stat-top"><span>Total users</span><Users /></div><strong>{users.length}</strong><div className="stat-note">staff accounts</div></div>
        <div className="stat-card green"><div className="stat-top"><span>Active</span><UserCircle /></div><strong>{users.filter((u) => u.status === 'Active').length}</strong><div className="stat-note">can sign in</div></div>
        <div className="stat-card amber"><div className="stat-top"><span>Inactive</span><UserCircle /></div><strong>{users.filter((u) => u.status === 'Inactive').length}</strong><div className="stat-note">deactivated</div></div>
        <div className="stat-card red"><div className="stat-top"><span>Pending registrations</span><UserPlus /></div><strong>{pendingCount}</strong><div className="stat-note">student sign-ups</div></div>
      </div>

      <section className="panel table-panel full-panel">
        <div className="tab-row">
          <button className={`tab-chip ${tab === 'users' ? 'active' : ''}`} onClick={() => { setTab('users'); setPageNum(1) }}><Users /> Staff users</button>
          <button className={`tab-chip ${tab === 'registrations' ? 'active' : ''}`} onClick={() => { setTab('registrations'); setPageNum(1) }}>Student registrations {pendingCount > 0 && <Badge tone="amber">{pendingCount}</Badge>}</button>
        </div>

        {banner && <div className="success-banner inline-banner"><Users /> {banner}</div>}

        <div className="toolbar">
          <div className="search">
            <Search />
            <input
              placeholder={tab === 'users' ? 'Search users by name, email, role or department…' : 'Search registrations by name, email or program…'}
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPageNum(1) }}
            />
          </div>
          {tab === 'users' && (
            <select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPageNum(1) }}>
              <option>All roles</option>
              {staffRoles.map((r) => <option key={r}>{r}</option>)}
            </select>
          )}
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPageNum(1) }}>
            <option>All statuses</option>
            {tab === 'users'
              ? <><option>Active</option><option>Inactive</option></>
              : <><option>Pending</option><option>Approved</option><option>Rejected</option></>}
          </select>
          <button className="button outline"><SlidersHorizontal /> Filters</button>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th className="num-col">#</th>
                {tab === 'users'
                  ? <><th>User</th><th>Role</th><th>Department / Faculty</th><th>Status</th><th>Created</th><th className="actions-col">Actions</th></>
                  : <><th>Student</th><th>Program</th><th>Intake</th><th>Submitted</th><th>Status</th><th className="actions-col">Actions</th></>}
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 && <tr><td colSpan={7} className="table-empty">No records match your search or filters.</td></tr>}
              {tab === 'users' && (visible as StaffUser[]).map((user, i) => (
                <tr key={user.id}>
                  <td className="num-col"><span className="row-number">{start + i + 1}</span></td>
                  <td><div className="person-cell"><div className="avatar applicant">{initials(user.name)}</div><div><strong>{user.name}</strong><span>{user.email}</span></div></div></td>
                  <td>{user.role}</td>
                  <td>{user.role === 'Dean' ? user.faculty || '—' : user.department}</td>
                  <td><Badge tone={user.status === 'Active' ? 'green' : 'neutral'}>{user.status}</Badge></td>
                  <td>{user.created}</td>
                  <td className="actions-col">
                    <div className="action-buttons">
                      <button className="row-action" title="View user" onClick={() => setModal({ mode: 'view', user })} aria-label="View user"><Eye /></button>
                      <button className="row-action" title="Edit user" onClick={() => setModal({ mode: 'edit', user })} aria-label="Edit user"><Pencil /></button>
                      <button className={`row-action ${user.status === 'Active' ? 'danger' : ''}`} title={user.status === 'Active' ? 'Deactivate account' : 'Activate account'} onClick={() => toggleUserStatus(user)} aria-label="Toggle account status"><Power /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {tab === 'registrations' && (visible as StudentRegistration[]).map((reg, i) => (
                <tr key={reg.id}>
                  <td className="num-col"><span className="row-number">{start + i + 1}</span></td>
                  <td><div className="person-cell"><div className="avatar applicant">{initials(reg.name)}</div><div><strong>{reg.name}</strong><span>{reg.email}</span></div></div></td>
                  <td>{reg.program}</td>
                  <td>{reg.intake}</td>
                  <td>{reg.submitted}</td>
                  <td><Badge tone={reg.status === 'Approved' ? 'green' : reg.status === 'Rejected' ? 'red' : 'amber'}>{reg.status}</Badge></td>
                  <td className="actions-col">
                    <div className="action-buttons">
                      <button className="row-action" title="View registration" onClick={() => setModal({ mode: 'view-reg', reg })} aria-label="View registration"><Eye /></button>
                      {reg.status === 'Pending' && <><button className="view-button approve" onClick={() => reviewReg(reg, 'Approved')}>Approve</button><button className="view-button reject" onClick={() => reviewReg(reg, 'Rejected')}>Reject</button></>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <span>Showing {rows.length === 0 ? 0 : start + 1}–{Math.min(start + pageSize, rows.length)} of {rows.length}</span>
          <div className="pagination-controls">
            <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPageNum(1) }} aria-label="Rows per page">
              {PAGE_SIZES.map((size) => <option key={size} value={size}>{size} / page</option>)}
            </select>
            <div className="pagination-pager">
              <button className="pagination-button" disabled={currentPage === 1} onClick={() => setPageNum(currentPage - 1)} aria-label="Previous page">‹</button>
              <span className="pagination-label">Page {currentPage} of {totalPages}</span>
              <button className="pagination-button" disabled={currentPage === totalPages} onClick={() => setPageNum(currentPage + 1)} aria-label="Next page">›</button>
            </div>
          </div>
        </div>
      </section>

      {modal && (
        <UserModal
          modal={modal}
          users={users}
          onClose={closeModal}
          onSave={saveUser}
          onReview={reviewReg}
          onSwitchToEdit={(user) => setModal({ mode: 'edit', user })}
        />
      )}
    </>
  )
}

function emptyUser(): StaffUser {
  return { id: '', name: '', email: '', role: '', department: '', faculty: '', phone: '', status: 'Active', created: '26 Oct 2026' }
}

function UserModal({ modal, users, onClose, onSave, onReview, onSwitchToEdit }:
{
  modal: NonNullable<Modal>
  users: StaffUser[]
  onClose: () => void
  onSave: (user: StaffUser) => void
  onReview: (reg: StudentRegistration, status: 'Approved' | 'Rejected') => void
  onSwitchToEdit: (user: StaffUser) => void
}) {
  const isReg = modal.mode === 'view-reg'
  const user: StaffUser | null = modal.mode === 'view' || modal.mode === 'edit' || modal.mode === 'add' ? modal.user : null
  const reg: StudentRegistration | null = modal.mode === 'view-reg' || modal.mode === 'approve-reg' ? modal.reg : null
  const isEdit = modal.mode === 'edit'
  const isView = modal.mode === 'view'
  const [form, setForm] = useState<StaffUser>(user ?? emptyUser())
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})

  const setField = (field: keyof StaffUser, value: string) => {
    setForm((f) => ({ ...f, [field]: value }))
    setErrors((p) => ({ ...p, [field]: undefined }))
  }

  const isDean = form.role === 'Dean'
  const isHod = form.role === 'Head of Department'

  const submit = () => {
    const next: Record<string, string | undefined> = {
      name: form.name.trim().length < 2 ? 'Enter the full name.' : undefined,
      email: validateEmail(form.email) ?? undefined,
      role: form.role ? undefined : 'Assign a role.',
      // Department is mandatory for HOD users (and kept for the other roles
      // that already require it) while Deans instead must have a faculty.
      department: isDean ? undefined : form.department.trim() ? undefined : 'Enter a department.',
      faculty: isDean && !form.faculty?.trim() ? 'Assign a faculty.' : undefined,
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    onSave(form)
  }

  const title = isReg ? 'Student registration' : isEdit ? 'Edit user' : isView ? 'User details' : 'Add user'
  const roleExists = form.id ? users.some((u) => u.id === form.id) : false

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close"><X /></button>
        <h2>{title}</h2>
        {isReg && reg && (
          <>
            <p>Review the student registration submitted from the public portal.</p>
            <div className="detail-list reg-detail">
              <div><span>Full name</span><strong>{reg.name}</strong></div>
              <div><span>Email address</span><strong>{reg.email}</strong></div>
              <div><span>Program</span><strong>{reg.program}</strong></div>
              <div><span>Intake</span><strong>{reg.intake}</strong></div>
              <div><span>Submitted</span><strong>{reg.submitted}</strong></div>
              <div><span>Status</span><Badge tone={reg.status === 'Approved' ? 'green' : reg.status === 'Rejected' ? 'red' : 'amber'}>{reg.status}</Badge></div>
            </div>
            {reg.status === 'Pending' && (
              <div className="status-actions">
                <button className="button primary" onClick={() => onReview(reg, 'Approved')}>Approve registration</button>
                <button className="button danger" onClick={() => onReview(reg, 'Rejected')}>Reject</button>
              </div>
            )}
          </>
        )}

        {!isReg && (
          <>
            {isView && <p>Account details for this staff member.</p>}
            {isEdit && <p>Update the account details. Changes apply once saved (UI demo).</p>}
            {modal.mode === 'add' && <p>Create a new staff account. Students register themselves from the public portal.{form.role === 'Head of Department' && ' HOD accounts are assigned to a department.'}{form.role === 'Dean' && ' Dean accounts are assigned to a faculty.'}</p>}
            <div className="form-grid two">
              <label className={isView ? 'read-only-field' : ''}>Full name *<input disabled={isView} value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="e.g. Faith Chepkemoi" />{errors.name && <span className="field-error">{errors.name}</span>}</label>
              <label className={isView ? 'read-only-field' : ''}>Email address *<input disabled={isView} type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} placeholder="name@chuka.ac.ke" />{errors.email && <span className="field-error">{errors.email}</span>}</label>
              <label className={isView ? 'read-only-field' : ''}>Assigned role *<select disabled={isView} value={form.role} onChange={(e) => setField('role', e.target.value)}><option value="">Select role</option>{staffRoles.map((r) => <option key={r}>{r}</option>)}</select>{errors.role && <span className="field-error">{errors.role}</span>}</label>
              {!isDean && <label className={isView ? 'read-only-field' : ''}>Department{isHod ? ' *' : ''}<input disabled={isView} value={form.department} onChange={(e) => setField('department', e.target.value)} placeholder={isHod ? 'e.g. School of Computing' : 'e.g. Registry & Admissions'} />{errors.department && <span className="field-error">{errors.department}</span>}</label>}
              {isDean && <label className={isView ? 'read-only-field' : ''}>Faculty *<input disabled={isView} value={form.faculty ?? ''} onChange={(e) => setField('faculty', e.target.value)} placeholder="e.g. Faculty of Science, Engineering & Technology" />{errors.faculty && <span className="field-error">{errors.faculty}</span>}</label>}
              <label className={isView ? 'read-only-field' : ''}>Phone number<input disabled={isView} value={form.phone} onChange={(e) => setField('phone', e.target.value)} placeholder="+254 700 000 000" /></label>
              <label className={isView ? 'read-only-field' : ''}>Account status<select disabled={isView} value={form.status} onChange={(e) => setField('status', e.target.value)}><option>Active</option><option>Inactive</option></select></label>
            </div>
            <div className="status-actions">
              <button className="button outline" onClick={onClose}>{isView ? 'Close' : 'Cancel'}</button>
              {!isView && <button className="button primary" onClick={submit}>{roleExists ? 'Save changes' : 'Create user'}</button>}
              {isView && <button className="button primary" onClick={() => onSwitchToEdit(form)}>Edit</button>}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
