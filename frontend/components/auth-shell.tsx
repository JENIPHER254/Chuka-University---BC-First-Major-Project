'use client'

import { GraduationCap } from 'lucide-react'
import type { ReactNode } from 'react'

const highlights = [
  'Real-time application approvals',
  'Semester registration & fee tracking',
  'Role-based access control',
]

const stats = [
  { value: '2026/27', label: 'Academic Year' },
  { value: '5', label: 'Approval Stages' },
  { value: '100%', label: 'Audit Ready' },
]

/** Split-screen frame shared by the sign-in and registration pages. */
export function AuthShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className={`auth-page ${wide ? 'auth-page-wide' : ''}`}>
      <main className="auth-form-panel">{children}</main>
      <aside className="auth-visual" aria-hidden="true">
        <div className="auth-visual-body">
          <h2>Chuka Registration Hub</h2>
          <p>
            Manage student applications, approvals, semester registration
            and fee balances in one secure workspace.
          </p>
          <ul className="auth-highlights">
            {highlights.map((item) => (
              <li key={item}>
                <span className="auth-check">
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5 6.5 12 13 4.5" /></svg>
                </span>
                {item}
              </li>
            ))}
          </ul>
          <div className="auth-divider" />
          <div className="auth-stats">
            {stats.map((stat) => (
              <div key={stat.label}>
                <strong>{stat.value}</strong>
                <span>{stat.label}</span>
              </div>
            ))}
          </div>
        </div>
        <p className="auth-visual-footer">Trusted across Chuka University's registry, faculty, finance and administration teams</p>
      </aside>
    </div>
  )
}

export function AuthBrand() {
  return (
    <div className="brand auth-brand">
      <div className="brand-mark"><GraduationCap /></div>
      <div>
        <strong>Chuka University</strong>
        <span>Student Admissions &amp; Registration</span>
      </div>
    </div>
  )
}
