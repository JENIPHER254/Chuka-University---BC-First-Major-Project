/**
 * Shared UI components used across the app shell and the role dashboards.
 */

'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Trash2,
} from 'lucide-react'

export function Badge({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'green' | 'amber' | 'red' | 'neutral' | 'blue' }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function StatCard({ label, value, note, icon: Icon, tone }: { label: string; value: string; note: string; icon: typeof ArrowUp; tone: string }) {
  return <div className={`stat-card ${tone}`}><div className="stat-top"><span>{label}</span><Icon /></div><strong>{value}</strong><div className="stat-note"><ArrowUp /> {note}</div></div>
}

const pageSizes = [10, 25, 50, 100]

function rowKey(row: Record<string, unknown>, type: string, index: number) {
  return String(row.no ?? row.admission ?? `${type}-${index}`)
}

export function DataTable({ rows, type, onView }: { rows: any[]; type: 'applications' | 'students'; onView: () => void }) {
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
                {type === 'applications' ? <><td>{row.intake}<span className="cell-sub">{row.year}</span></td><td><Badge tone={row.fee === 'Paid' ? 'green' : 'amber'}>{row.fee}</Badge></td><td><Badge tone={row.status === 'Approved' ? 'green' : row.status === 'Under Review' ? 'green' : 'amber'}>{row.status}</Badge></td></> : <><td>{row.year}</td><td>{row.date}</td><td><Badge tone={row.status === 'Active' ? 'green' : 'neutral'}>{row.status}</Badge></td></>}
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
