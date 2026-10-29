'use client'

import {
  BadgeCheck,
  ClipboardCheck,
  CreditCard,
  FilePlus2,
  GraduationCap,
  KeyRound,
  Landmark,
  UserCheck,
} from 'lucide-react'

const steps = [
  {
    number: '01',
    title: 'Student creates an account',
    actor: 'Student / Applicant',
    description: 'The applicant completes the public registration form and submits personal, contact, programme, and academic-year details.',
    action: 'Portal: /register',
    icon: KeyRound,
    tone: 'blue',
  },
  {
    number: '02',
    title: 'Application is received',
    actor: 'API + Business Central',
    description: 'The API creates a Draft application, assigns an application number, and creates an inactive student portal account.',
    action: 'CreateApplication',
    icon: FilePlus2,
    tone: 'green',
  },
  {
    number: '03',
    title: 'Fee is recorded',
    actor: 'Finance Officer',
    description: 'Finance records or confirms the application fee according to the university process before the application is submitted for review.',
    action: 'Fee verification',
    icon: CreditCard,
    tone: 'amber',
  },
  {
    number: '04',
    title: 'Application is submitted',
    actor: 'Admissions Officer',
    description: 'Admissions verifies the application and submits it into the approval workflow. Draft applications cannot skip this step.',
    action: 'Submit application',
    icon: ClipboardCheck,
    tone: 'blue',
  },
  {
    number: '05',
    title: 'Department review',
    actor: 'Head of Department',
    description: 'The HOD reviews the applicant against the programme and either approves the application for the Dean or rejects it with a reason.',
    action: 'HOD decision',
    icon: UserCheck,
    tone: 'purple',
  },
  {
    number: '06',
    title: 'Faculty approval',
    actor: 'Dean',
    description: 'The Dean reviews HOD-approved applications and either approves admission or rejects the application with comments.',
    action: 'Dean decision',
    icon: BadgeCheck,
    tone: 'green',
  },
  {
    number: '07',
    title: 'Student is admitted',
    actor: 'Business Central + Admissions',
    description: 'Business Central creates the admitted student and linked Customer. The account can then be activated for portal access.',
    action: 'Student admission',
    icon: GraduationCap,
    tone: 'blue',
  },
  {
    number: '08',
    title: 'Semester registration',
    actor: 'Registrar',
    description: 'The Registrar creates the semester registration, adds approved units, checks eligibility, and commits the registration.',
    action: 'Registration + units',
    icon: Landmark,
    tone: 'amber',
  },
] as const

export function AdmissionFlowPage() {
  return (
    <div className="flow-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administration</p>
          <h2>Admission and registration flow</h2>
          <p className="muted">A start-to-finish view of the student journey and the person responsible at each stage.</p>
        </div>
      </div>

      <div className="flow-intro panel">
        <div className="flow-intro-icon"><GraduationCap /></div>
        <div>
          <h3>How a student moves through the system</h3>
          <p>Each stage has one accountable role. The API and Business Central enforce the order; users should complete the steps from top to bottom.</p>
        </div>
      </div>

      <section className="flow-timeline" aria-label="Admission and registration workflow">
        {steps.map((step, index) => {
          const Icon = step.icon
          return (
            <article className="flow-step panel" key={step.number}>
              <div className={`flow-step-icon ${step.tone}`}><Icon /></div>
              <div className="flow-step-number">{step.number}</div>
              <div className="flow-step-body">
                <div className="flow-step-heading"><h3>{step.title}</h3><span className="flow-actor">{step.actor}</span></div>
                <p>{step.description}</p>
                <span className="flow-action">{step.action}</span>
              </div>
              {index < steps.length - 1 && <div className="flow-connector" aria-hidden="true" />}
            </article>
          )
        })}
      </section>
    </div>
  )
}
