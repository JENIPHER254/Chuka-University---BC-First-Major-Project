/**
 * UI scaffolding — types and pure helpers only.
 *
 * This file used to hold demo records (staff, students, fees, activity). Those are
 * gone: Business Central is the source of truth, and a screen with no data must show
 * an empty state rather than a plausible-looking invented row. Every exported
 * dataset below is deliberately empty.
 *
 * What remains here is what has no backend source yet:
 *  - the TypeScript shapes the existing tables render,
 *  - workflow status vocabulary and badge tones,
 *  - the 50% fee threshold constant (a university rule, not a record).
 *
 * Screens that are wired to the API import from `lib/api/endpoints` instead. The
 * remaining ones render their existing "no records" state; when each screen gets a
 * real endpoint, its dataset moves to the API and the type here can go.
 */

export type StaffUser = {
  id: string
  name: string
  email: string
  role: string
  /** Department is required for HOD users; faculty is required for Deans. */
  department: string
  faculty?: string
  phone: string
  status: 'Active' | 'Inactive'
  created: string
}

export type StudentRegistration = {
  id: string
  name: string
  email: string
  program: string
  intake: string
  submitted: string
  status: 'Pending' | 'Approved' | 'Rejected'
}

/** Roles offered by the User Management screen, as display labels. */
export const staffRoles = [
  'System Administrator',
  'Admissions Officer',
  'Registrar',
  'Finance Officer',
  'Lecturer',
  'Vice-Chancellor',
  'Head of Department',
  'Dean',
]

/** Legacy staff records: portal accounts now come from `/api/v1/users`. */
export const staffUsers: StaffUser[] = []

/** Public registrations are not stored in Business Central yet. */
export const seedRegistrations: StudentRegistration[] = []

export type Application = {
  no: string
  name: string
  gender: string
  program: string
  intake: string
  year: string
  date: string
  fee: string
  status: string
}

/** Applications come from `/api/v1/applications`; this list stays empty. */
export const applications: Application[] = []

export const workflowStatuses = [
  'Draft',
  'Submitted',
  'Pending HOD Approval',
  'Pending Dean Approval',
  'Approved',
  'Admitted',
  'Pending VC Signature',
  'Signed',
  'Rejected',
  'Returned for Correction',
] as const

export type WorkflowStatus = (typeof workflowStatuses)[number]

export type ApprovalEvent = {
  stage: 'Applicant' | 'HOD' | 'Dean' | 'VC'
  action: 'Submitted' | 'Approved' | 'Rejected' | 'Returned' | 'Signed'
  reviewer: string
  date: string
  comment?: string
}

export type WorkflowApplication = {
  no: string
  name: string
  gender: string
  program: string
  department: string
  faculty: string
  intake: string
  year: string
  submitted: string
  fee: 'Paid' | 'Pending'
  status: WorkflowStatus
  applicant: {
    dob: string
    nationality: string
    idNumber: string
    email: string
    phone: string
    address: string
  }
  parent: {
    name: string
    relation: string
    phone: string
    email: string
  }
  history: ApprovalEvent[]
}

/**
 * Department and faculty scoping.
 *
 * The UI used to scope demo rows to a hardcoded department/faculty. Scoping is a
 * server-side decision (the API enforces which records a role may read), so these
 * stay empty rather than naming a department that has no basis in Business Central.
 */
export const hodDepartment = ''
export const deanFaculty = ''

export const staffDepartments: string[] = []
export const staffFaculties: string[] = []

/** Approval workflow records come from the application endpoints. */
export const workflowApplications: WorkflowApplication[] = []

export type AdmissionLetter = {
  ref: string
  applicationNo: string
  applicant: string
  admissionNo: string
  program: string
  faculty: string
  intake: string
  academicYear: string
  reportingDate: string
  feeStructure: string
  status: 'Pending VC Signature' | 'Signed'
  signedDate?: string
  signatory?: string
}

/** Admission letters are AL reports; nothing is exposed to the portal yet. */
export const admissionLetters: AdmissionLetter[] = []

export function workflowStatusTone(status: string): 'green' | 'amber' | 'red' | 'neutral' | 'blue' {
  if (status === 'Approved' || status === 'Admitted' || status === 'Signed') return 'green'
  if (status === 'Rejected') return 'red'
  if (status === 'Returned for Correction') return 'blue'
  if (status === 'Draft') return 'neutral'
  return 'amber'
}

export type Program = {
  code: string
  name: string
  department: string
  faculty: string
  level: string
  duration: string
  capacity: number
  enrolled: number
  status: 'Active' | 'Inactive'
}

/** Programmes come from AL API page 50183 through `/api/v1/programmes`. */
export const programs: Program[] = []

/**
 * Programmes carry no department/faculty in Business Central today, so there is no
 * honest mapping to return. Empty is the truthful answer; screens fall back to
 * their own "—".
 */
export function programToDepartment(_program: string): string {
  return ''
}

/** Department → parent faculty. No such mapping exists in Business Central yet. */
export function departmentToFaculty(_department: string): string {
  return ''
}

export type Lecturer = {
  staffNo: string
  name: string
  gender: string
  email: string
  phone: string
  department: string
  faculty: string
  designation: string
  unitsAssigned: number
  studentsTaught: number
  status: 'Active' | 'Inactive'
}

/** No lecturer object exists in AL or the API; the screen shows an empty state. */
export const lecturers: Lecturer[] = []

export type Unit = {
  code: string
  title: string
  credit: number
  program: string
  department: string
  lecturer: string
  yearOfStudy: number
  semester: 1 | 2
  capacity: number
  enrolled: number
  status: 'Active' | 'Inactive'
}

/** Units come from AL API page 50186 through `/api/v1/units`. */
export const units: Unit[] = []

export type AcademicYearRow = {
  year: string
  starts: string
  ends: string
  semesters: number
  intakes: string
  status: string
}

/**
 * Academic years are read from `/api/v1/academic-years` by the Academic Years page;
 * this row shape is only used by screens that have no wiring yet.
 */
export const academicYears: AcademicYearRow[] = []

export type SemesterTermRow = {
  term: string
  starts: string
  ends: string
  registrationCloses: string
  status: string
}

export const semesterTerms: SemesterTermRow[] = []

export type Student = {
  admission: string
  name: string
  gender: string
  email: string
  phone: string
  program: string
  department: string
  faculty: string
  year: string
  yearOfStudy: number
  semester: 1 | 2
  intake: string
  date: string
  admissionStatus: 'Active' | 'Deferred' | 'Completed'
  registration: 'Registered' | 'Pending' | 'Not Registered'
}

/** Students come from Business Central through `/api/v1/students`. */
export const students: Student[] = []

export type SemesterRegistration = {
  ref: string
  admission: string
  name: string
  program: string
  department: string
  academicYear: string
  semester: 1 | 2
  units: number
  submitted: string
  status: 'Approved' | 'Pending' | 'Rejected' | 'Deferred'
}

export const semesterRegistrations: SemesterRegistration[] = []

export type UnitRegistration = {
  ref: string
  admission: string
  name: string
  unit: string
  unitTitle: string
  program: string
  department: string
  academicYear: string
  date: string
  status: 'Approved' | 'Pending' | 'Rejected'
}

export const unitRegistrations: UnitRegistration[] = []

export type StudentCharge = {
  ref: string
  admission: string
  name: string
  program: string
  department: string
  charge: string
  semester: string
  amount: number
  date: string
  status: 'Posted' | 'Pending'
}

/** Charges come from AL API page 50191 through `/api/v1/charges`. */
export const studentCharges: StudentCharge[] = []

export type FeePayment = {
  ref: string
  admission: string
  name: string
  program: string
  department: string
  detail: string
  amount: number
  method: 'M-Pesa' | 'Bank transfer' | 'Card' | 'Cheque'
  date: string
  status: 'Paid' | 'Open' | 'Pending'
}

export const feePayments: FeePayment[] = []

export type FeeTransaction = {
  ref: string
  student: string
  detail: string
  amount: string
  method: string
  date: string
  status: string
}

export const feeTransactions: FeeTransaction[] = []

export type FeeBalance = {
  admission: string
  name: string
  program: string
  department: string
  semester: string
  invoiced: number
  paid: number
  balance: number
  percentPaid: number
  threshold: 50
  thresholdMet: boolean
}

export const feeBalances: FeeBalance[] = []

/** The 50% fee-payment threshold required before full registration approval. */
export const FEE_THRESHOLD_PERCENT = 50

export type LecturerCourse = {
  code: string
  title: string
  students: number
  units: number
  semester: string
}

export const lecturerCourses: LecturerCourse[] = []

export type SystemActivity = { id: string; title: string; meta: string }

/** There is no audit-feed endpoint yet; the dashboard shows an empty state. */
export const systemActivity: SystemActivity[] = []
