/**
 * Administration · User Management.
 *
 * Portal accounts live in Business Central (`CHU Portal User`, table 50176) and are
 * managed through `/api/v1/users`; this screen never invents a row, a count or a
 * successful save. Loading, failure and empty states use the same markup the other
 * pages already use.
 *
 * The fields here are the fields the screen already had. Two of the eight role
 * options (Lecturer, Vice-Chancellor) are real portal roles with no data surface
 * yet, and the student-registrations tab has no Business Central source yet, so it
 * says so rather than showing placeholder people.
 */
'use client'

import { useMemo, useState } from 'react'
import {
  AlertCircle,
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

import { Badge, Pagination, useTablePagination } from '@/components/shared'
import { validateEmail } from '@/lib/auth'
import { api, type PortalUser } from '@/lib/api/endpoints'
import { apiErrorMessage } from '@/lib/api/client'
import { useApi } from '@/lib/api/hooks'

/** Portal roles as the screen labels them, mapped to AL enum 50113 names. */
const ROLE_OPTIONS = [
  { code: 'ADMIN', label: 'System Administrator' },
  { code: 'ADMISSIONS_OFFICER', label: 'Admissions Officer' },
  { code: 'REGISTRAR', label: 'Registrar' },
  { code: 'FINANCE', label: 'Finance Officer' },
  { code: 'LECTURER', label: 'Lecturer' },
  { code: 'VICE_CHANCELLOR', label: 'Vice-Chancellor' },
  { code: 'HOD', label: 'Head of Department' },
  { code: 'DEAN', label: 'Dean' },
] as const

const roleLabel = (code: string) => ROLE_OPTIONS.find((option) => option.code === code)?.label ?? code
const roleCode = (label: string) => ROLE_OPTIONS.find((option) => option.label === label)?.code ?? label

const initials = (name: string) =>
  name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

const formatDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—'

type FormUser = {
  email: string
  name: string
  roleLabel: string
  department: string
  faculty: string
  phoneNo: string
  active: boolean
}

type Modal = { mode: 'view' | 'edit' | 'add'; user: PortalUser | null } | null

const emptyUser = (): FormUser => ({
  email: '',
  name: '',
  roleLabel: '',
  department: '',
  faculty: '',
  phoneNo: '',
  active: true,
})

const formFrom = (user: PortalUser): FormUser => ({
  email: user.email,
  name: user.name,
  roleLabel: roleLabel(user.role),
  department: user.department ?? '',
  faculty: user.faculty ?? '',
  phoneNo: user.phoneNo ?? '',
  active: user.active,
})

export function UserManagement() {
  const [tab, setTab] = useState<'users' | 'registrations'>('users')
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('All roles')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [modal, setModal] = useState<Modal>(null)
  const [banner, setBanner] = useState<{ tone: 'ok' | 'error'; message: string } | null>(null)

  const { status, data, error, reload } = useApi(() => api.users.list({ top: 100 }), [])
  const users = data?.items ?? []

  const filteredUsers = useMemo(
    () =>
      users.filter(
        (user) =>
          (user.name + user.email + roleLabel(user.role) + user.department + user.faculty)
            .toLowerCase()
            .includes(query.toLowerCase()) &&
          (roleFilter === 'All roles' || roleLabel(user.role) === roleFilter) &&
          (statusFilter === 'All statuses' ||
            (statusFilter === 'Active' ? user.active : !user.active)),
      ),
    [users, query, roleFilter, statusFilter],
  )

  const paging = useTablePagination(filteredUsers.length)
  const visible = filteredUsers.slice(paging.start, paging.start + paging.pageSize)

  const flash = (tone: 'ok' | 'error', message: string) => {
    setBanner({ tone, message })
    window.setTimeout(() => setBanner(null), 5000)
  }

  const toggleUserStatus = async (user: PortalUser) => {
    try {
      const updated = await api.users.update(user.email, { active: !user.active })
      flash(
        'ok',
        updated.active
          ? `${updated.name}'s account was activated in Business Central.`
          : `${updated.name}'s account was deactivated; every session it held has ended.`,
      )
      reload()
    } catch (err) {
      flash('error', apiErrorMessage(err))
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administration</p>
          <h2>User management</h2>
          <p className="muted">Manage staff accounts and review public student registrations.</p>
        </div>
        <button className="button primary" onClick={() => setModal({ mode: 'add', user: null })}>
          <Plus /> Add user
        </button>
      </div>

      <div className="stat-grid stat-grid-4">
        <div className="stat-card blue">
          <div className="stat-top"><span>Total users</span><Users /></div>
          <strong>{status === 'ready' ? users.length : '—'}</strong>
          <div className="stat-note">portal accounts</div>
        </div>
        <div className="stat-card green">
          <div className="stat-top"><span>Active</span><UserCircle /></div>
          <strong>{status === 'ready' ? users.filter((user) => user.active).length : '—'}</strong>
          <div className="stat-note">can sign in</div>
        </div>
        <div className="stat-card amber">
          <div className="stat-top"><span>Inactive</span><UserCircle /></div>
          <strong>{status === 'ready' ? users.filter((user) => !user.active).length : '—'}</strong>
          <div className="stat-note">deactivated</div>
        </div>
        <div className="stat-card red">
          <div className="stat-top"><span>Pending registrations</span><UserPlus /></div>
          <strong>—</strong>
          <div className="stat-note">no Business Central source yet</div>
        </div>
      </div>

      <section className="panel table-panel full-panel">
        <div className="tab-row">
          <button
            className={`tab-chip ${tab === 'users' ? 'active' : ''}`}
            onClick={() => { setTab('users'); paging.resetToFirst() }}
          >
            <Users /> Staff users
          </button>
          <button
            className={`tab-chip ${tab === 'registrations' ? 'active' : ''}`}
            onClick={() => { setTab('registrations'); paging.resetToFirst() }}
          >
            Student registrations
          </button>
        </div>

        {banner && (
          <div className={banner.tone === 'ok' ? 'success-banner inline-banner' : 'form-error-banner'} role="status">
            <Users /> {banner.message}
          </div>
        )}

        {status === 'error' && (
          <div className="form-error-banner" role="alert">
            {apiErrorMessage(error)} <button className="link-button" onClick={reload}>Retry</button>
          </div>
        )}

        <div className="toolbar">
          <div className="search">
            <Search />
            <input
              placeholder={
                tab === 'users'
                  ? 'Search users by name, email, role or department…'
                  : 'Search registrations by name, email or program…'
              }
              value={query}
              onChange={(e) => { setQuery(e.target.value); paging.resetToFirst() }}
            />
          </div>
          {tab === 'users' && (
            <select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); paging.resetToFirst() }}>
              <option>All roles</option>
              {ROLE_OPTIONS.map((option) => (
                <option key={option.code}>{option.label}</option>
              ))}
            </select>
          )}
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); paging.resetToFirst() }}>
            <option>All statuses</option>
            {tab === 'users' ? (
              <><option>Active</option><option>Inactive</option></>
            ) : (
              <><option>Pending</option><option>Approved</option><option>Rejected</option></>
            )}
          </select>
          <button className="button outline"><SlidersHorizontal /> Filters</button>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th className="num-col">#</th>
                {tab === 'users' ? (
                  <>
                    <th>User</th>
                    <th>Role</th>
                    <th>Department / Faculty</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th className="actions-col">Actions</th>
                  </>
                ) : (
                  <>
                    <th>Student</th>
                    <th>Program</th>
                    <th>Intake</th>
                    <th>Submitted</th>
                    <th>Status</th>
                    <th className="actions-col">Actions</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {tab === 'users' && status === 'loading' && (
                <tr><td colSpan={7} className="table-empty">Loading portal accounts from Business Central…</td></tr>
              )}
              {tab === 'users' && status === 'error' && (
                <tr><td colSpan={7} className="table-empty">Business Central could not be reached, so no accounts are shown.</td></tr>
              )}
              {tab === 'users' && status === 'ready' && visible.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    {users.length === 0
                      ? 'No portal accounts exist yet. Create the first administrator on the "CHU Portal Users" page in Business Central.'
                      : 'No records match your search or filters.'}
                  </td>
                </tr>
              )}
              {tab === 'users' && visible.map((user, i) => (
                <tr key={user.email}>
                  <td className="num-col"><span className="row-number">{paging.start + i + 1}</span></td>
                  <td>
                    <div className="person-cell">
                      <div className="avatar applicant">{initials(user.name)}</div>
                      <div><strong>{user.name}</strong><span>{user.email}</span></div>
                    </div>
                  </td>
                  <td>{roleLabel(user.role)}</td>
                  <td>{user.role === 'DEAN' ? user.faculty || '—' : user.department || '—'}</td>
                  <td><Badge tone={user.active ? 'green' : 'neutral'}>{user.active ? 'Active' : 'Inactive'}</Badge></td>
                  <td>{formatDate(user.createdAt)}</td>
                  <td className="actions-col">
                    <div className="action-buttons">
                      <button className="row-action" title="View user" onClick={() => setModal({ mode: 'view', user })} aria-label="View user"><Eye /></button>
                      <button className="row-action" title="Edit user" onClick={() => setModal({ mode: 'edit', user })} aria-label="Edit user"><Pencil /></button>
                      <button
                        className={`row-action ${user.active ? 'danger' : ''}`}
                        title={user.active ? 'Deactivate account' : 'Activate account'}
                        onClick={() => toggleUserStatus(user)}
                        aria-label="Toggle account status"
                      >
                        <Power />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {tab === 'registrations' && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    Public student registrations are not stored in Business Central yet, so there is
                    nothing to review here. Admitted students appear under Admitted Students once the
                    Dean approves an application.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          total={tab === 'users' ? filteredUsers.length : 0}
          current={paging.currentPage}
          totalPages={paging.totalPages}
          pageSize={paging.pageSize}
          onPage={paging.setPageNum}
          onPageSize={paging.setPageSize}
          unit={tab === 'users' ? 'users' : 'registrations'}
        />
      </section>

      {modal && (
        <UserModal
          modal={modal}
          onClose={() => setModal(null)}
          onSaved={(message) => { setModal(null); flash('ok', message); reload() }}
        />
      )}
    </>
  )
}

function UserModal({
  modal,
  onClose,
  onSaved,
}: {
  modal: NonNullable<Modal>
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const isView = modal.mode === 'view'
  const isEdit = modal.mode === 'edit'
  const [form, setForm] = useState<FormUser>(modal.user ? formFrom(modal.user) : emptyUser())
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const setField = (field: keyof FormUser, value: string | boolean) => {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setSaveError(null)
  }

  const isDean = form.roleLabel === 'Dean'
  const isHod = form.roleLabel === 'Head of Department'

  const submit = async () => {
    const next: Record<string, string | undefined> = {
      name: form.name.trim().length < 2 ? 'Enter the full name.' : undefined,
      email: validateEmail(form.email) ?? undefined,
      roleLabel: form.roleLabel ? undefined : 'Assign a role.',
      department: isDean ? undefined : form.department.trim() ? undefined : 'Enter a department.',
      faculty: isDean && !form.faculty.trim() ? 'Assign a faculty.' : undefined,
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return

    const payload = {
      email: form.email.trim().toLowerCase(),
      name: form.name.trim(),
      role: roleCode(form.roleLabel),
      department: form.department.trim(),
      faculty: form.faculty.trim(),
      phoneNo: form.phoneNo.trim(),
      active: form.active,
    }

    setSaving(true)
    try {
      if (isEdit && modal.user) {
        const updated = await api.users.update(modal.user.email, payload)
        onSaved(`${updated.name}'s account was updated in Business Central.`)
      } else {
        const created = await api.users.create(payload)

        onSaved(
          `${created.name}'s account was created in Business Central with the temporary password 12345678. ` +
            'Give them their email address and that password directly; they must change it on first sign-in.',
        )
      }
    } catch (err) {
      // The API's own message: a duplicate email, a validation rule or a BC failure.
      // Never replaced with a friendly fiction.
      setSaveError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const title = isEdit ? 'Edit user' : isView ? 'User details' : 'Add user'

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close"><X /></button>
        <h2>{title}</h2>

        {isView && <p>Account details stored in Business Central.</p>}
        {isEdit && <p>Update the account details. A role or status change ends that account&apos;s sessions.</p>}
        {modal.mode === 'add' && (
          <p>
            Create a new staff account in Business Central. It starts with the temporary password
            <strong> 12345678</strong>, which you pass to the user yourself;
            the API requires them to change it before they can use the portal.
            {isHod && ' HOD accounts are assigned to a department.'}
            {isDean && ' Dean accounts are assigned to a faculty.'}
          </p>
        )}

        {saveError && <div className="form-error-banner" role="alert">{saveError}</div>}

        <div className="form-grid two">
          <label className={isView ? 'read-only-field' : ''}>
            Full name *
            <input disabled={isView} value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="e.g. Faith Chepkemoi" />
            {errors.name && <span className="field-error">{errors.name}</span>}
          </label>
          <label className={isView ? 'read-only-field' : ''}>
            Email address *
            <input disabled={isView} type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} placeholder="name@chuka.ac.ke" />
            {errors.email && <span className="field-error">{errors.email}</span>}
          </label>
          <label className={isView ? 'read-only-field' : ''}>
            Assigned role *
            <select disabled={isView} value={form.roleLabel} onChange={(e) => setField('roleLabel', e.target.value)}>
              <option value="">Select role</option>
              {ROLE_OPTIONS.map((option) => <option key={option.code}>{option.label}</option>)}
            </select>
            {errors.roleLabel && <span className="field-error">{errors.roleLabel}</span>}
          </label>
          {!isDean && (
            <label className={isView ? 'read-only-field' : ''}>
              Department{isHod ? ' *' : ''}
              <input disabled={isView} value={form.department} onChange={(e) => setField('department', e.target.value)} placeholder={isHod ? 'e.g. School of Computing' : 'e.g. Registry & Admissions'} />
              {errors.department && <span className="field-error">{errors.department}</span>}
            </label>
          )}
          {isDean && (
            <label className={isView ? 'read-only-field' : ''}>
              Faculty *
              <input disabled={isView} value={form.faculty} onChange={(e) => setField('faculty', e.target.value)} placeholder="e.g. Faculty of Science, Engineering & Technology" />
              {errors.faculty && <span className="field-error">{errors.faculty}</span>}
            </label>
          )}
          <label className={isView ? 'read-only-field' : ''}>
            Phone number
            <input disabled={isView} value={form.phoneNo} onChange={(e) => setField('phoneNo', e.target.value)} placeholder="+254 700 000 000" />
          </label>
          <label className={isView ? 'read-only-field' : ''}>
            Account status
            <select disabled={isView} value={form.active ? 'Active' : 'Inactive'} onChange={(e) => setField('active', e.target.value === 'Active')}>
              <option>Active</option>
              <option>Inactive</option>
            </select>
          </label>
        </div>

        {isView && modal.user && (
          <div className="detail-list reg-detail">
            <div><span>Linked customer</span><strong>{modal.user.customerNo || '—'}</strong></div>
            <div><span>Last sign in</span><strong>{modal.user.lastLoginAt ? formatDate(modal.user.lastLoginAt) : 'Never'}</strong></div>
            <div><span>Password set</span><strong>{modal.user.passwordChangedAt ? formatDate(modal.user.passwordChangedAt) : 'Not set'}</strong></div>
          </div>
        )}

        {isView && (
          <div className="status-actions">
            <button className="button outline" onClick={onClose}>Close</button>
          </div>
        )}

        {!isView && (
          <>
            {!isEdit && (
              <div className="info-panel">
                <AlertCircle />
                <div>
                  <strong>Sign-in details</strong>
                  <p>
                    The temporary password <strong>12345678</strong> is set by the API. No email is sent:
                    tell the user their email address and that password yourself. They cannot use the
                    portal until they replace it.
                  </p>
                </div>
              </div>
            )}
            <div className="status-actions">
              <button className="button outline" onClick={onClose} disabled={saving}>Cancel</button>
              <button className="button primary" onClick={submit} disabled={saving}>
                {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create user'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
