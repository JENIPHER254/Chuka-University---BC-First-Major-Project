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

/**
 * Statistic card.
 *
 * `showTrend` controls the upward arrow that sits before the note. It defaults to
 * true for the cards whose note is a period-over-period comparison; a card whose
 * note is a plain description passes `false`, because an arrow implies growth the
 * data does not establish.
 */
export function StatCard({ label, value, note, icon: Icon, tone, showTrend = true }: { label: string; value: string; note: string; icon: typeof ArrowUp; tone: string; showTrend?: boolean }) {
  return <div className={`stat-card ${tone}`}><div className="stat-top"><span>{label}</span><Icon /></div><strong>{value}</strong><div className="stat-note">{showTrend && <ArrowUp />} {note}</div></div>
}

/* ------------------------------------------------------------------ */
/* Reusable pagination (all data tables)                                 */
/* ------------------------------------------------------------------ */

export const PAGE_SIZES = [10, 25, 50, 100]

/**
 * Page-state hook shared by every paginated table. Calling `setPageSize`
 * resets to the first page; `resetToFirst()` lets owners jump back when a
 * search term or filter changes (paging preserves filters, filters reset page).
 */
export function useTablePagination(totalRows: number) {
  const [pageNum, setPageNum] = useState(1)
  const [pageSize, setPageSizeRaw] = useState(10)

  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize))
  const currentPage = Math.min(Math.max(1, pageNum), totalPages)

  // Keep the page marker in range when filtering shrinks the dataset.
  useEffect(() => { if (pageNum !== currentPage) setPageNum(currentPage) }, [pageNum, currentPage])

  const start = (currentPage - 1) * pageSize
  const end = Math.min(start + pageSize, totalRows)

  return {
    currentPage,
    totalPages,
    pageSize,
    start,
    end,
    setPageNum,
    setPageSize: (size: number) => { setPageSizeRaw(size); setPageNum(1) },
    resetToFirst: () => setPageNum(1),
    /** Slice helper for the current page of any row array. */
    slice: <T,>(rows: T[]): T[] => rows.slice(start, start + pageSize),
  }
}

type PageNumber = number | 'gap'

/** Densely packed page numbers with ellipsis gaps around the current page. */
function pageNumbers(current: number, total: number): PageNumber[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const wanted = new Set([1, 2, current - 1, current, current + 1, total - 1, total])
  const list = [...wanted].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b)
  const out: PageNumber[] = []
  let previous = 0
  for (const page of list) {
    if (page - previous > 1) out.push('gap')
    out.push(page)
    previous = page
  }
  return out
}

export function Pagination({ total, current, totalPages, pageSize, onPage, onPageSize, unit = 'records' }: {
  total: number
  current: number
  totalPages: number
  pageSize: number
  onPage: (page: number) => void
  onPageSize: (size: number) => void
  unit?: string
}) {
  const from = total === 0 ? 0 : (current - 1) * pageSize + 1
  const to = Math.min((current - 1) * pageSize + pageSize, total)
  return (
    <div className="pagination">
      <span>
        Showing {from}–{to} of {total} {unit} · Page {current} of {totalPages}
      </span>
      <div className="pagination-controls">
        <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))} aria-label="Rows per page">
          {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size} / page</option>)}
        </select>
        <div className="pagination-pager">
          <button className="pagination-button" disabled={current === 1} onClick={() => onPage(current - 1)} aria-label="Previous page"><ChevronLeft /></button>
          <div className="pagination-numbers" role="navigation" aria-label="Page numbers">
            {pageNumbers(current, totalPages).map((page, i) =>
              page === 'gap'
                ? <span key={`gap-${i}`} className="pagination-gap">…</span>
                : <button
                    key={page}
                    className={`pagination-page ${page === current ? 'active' : ''}`}
                    aria-current={page === current ? 'page' : undefined}
                    onClick={() => onPage(page)}
                  >{page}</button>,
            )}
          </div>
          <button className="pagination-button" disabled={current === totalPages} onClick={() => onPage(current + 1)} aria-label="Next page"><ChevronRight /></button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Data tables (applications + admitted students)                        */
/* ------------------------------------------------------------------ */

function rowKey(row: Record<string, unknown>, type: string, index: number) {
  return String(row.no ?? row.admission ?? `${type}-${index}`)
}

export function DataTable({ rows, type, onView }: { rows: any[]; type: 'applications' | 'students'; onView: () => void }) {
  const [hidden, setHidden] = useState<Set<string>>(new Set())

  // Deleted rows disappear from this session's paging and numbering.
  const data = useMemo(() => rows.filter((row, index) => !hidden.has(rowKey(row, type, index))), [rows, hidden, type])

  const paging = useTablePagination(data.length)
  const visibleRows = paging.slice(data)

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
                <td className="num-col"><span className="row-number">{paging.start + index + 1}</span></td>
                <td><strong>{row.no || row.admission}</strong><span className="cell-sub">{row.date}</span></td>
                <td><div className="person-cell"><div className="avatar applicant">{row.name.split(' ').map((n: string) => n[0]).join('')}</div><div><strong>{row.name}</strong><span>{row.gender}</span></div></div></td>
                <td>{row.program}</td>
                {type === 'applications' ? <><td>{row.intake}<span className="cell-sub">{row.year}</span></td><td><Badge tone={row.fee === 'Paid' ? 'green' : 'amber'}>{row.fee}</Badge></td><td><Badge tone={row.status === 'Approved' ? 'green' : row.status === 'Under Review' ? 'green' : 'amber'}>{row.status}</Badge></td></> : <><td>{row.year}</td><td>{row.date}</td><td><Badge tone={(row.status ?? row.admissionStatus) === 'Active' ? 'green' : 'neutral'}>{row.status ?? row.admissionStatus}</Badge></td></>}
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
      <Pagination total={data.length} current={paging.currentPage} totalPages={paging.totalPages} pageSize={paging.pageSize} onPage={paging.setPageNum} onPageSize={paging.setPageSize} />
    </div>
  )
}
