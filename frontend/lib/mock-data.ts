/**
 * UI-only demo data for the prototype. Nothing here touches an API or
 * a database; pages import directly and manage state locally.
 *
 * Generated datasets (students, registrations, fees…) are deterministic so the
 * tables demo pagination and filtering with the same records on every load.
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

/* ------------------------------------------------------------------ */
/* Staff accounts (managed by the administrator)                        */
/* ------------------------------------------------------------------ */

export const staffUsers: StaffUser[] = [
  { id: 'U-001', name: 'Sarah Admin', email: 'sarah.admin@university.edu', role: 'System Administrator', department: 'ICT Directorate', phone: '+254 700 123 456', status: 'Active', created: '12 Jan 2025' },
  { id: 'U-002', name: 'Mercy Wambui', email: 'mercy.wambui@university.edu', role: 'Admissions Officer', department: 'Registry & Admissions', phone: '+254 711 223 344', status: 'Active', created: '04 Mar 2025' },
  { id: 'U-003', name: 'David Karanja', email: 'david.karanja@university.edu', role: 'Registrar', department: 'Academic Registry', phone: '+254 722 456 789', status: 'Active', created: '18 Mar 2025' },
  { id: 'U-004', name: 'Esther Mumo', email: 'esther.mumo@university.edu', role: 'Finance Officer', department: 'Finance Office', phone: '+254 733 987 610', status: 'Active', created: '27 Apr 2025' },
  { id: 'U-005', name: 'Prof. James Mwangi', email: 'james.mwangi@university.edu', role: 'Lecturer', department: 'School of Computing', phone: '+254 701 555 234', status: 'Active', created: '02 Jun 2025' },
  { id: 'U-006', name: 'Dr. Alice Wairimu', email: 'alice.wairimu@university.edu', role: 'Lecturer', department: 'School of Business', phone: '+254 720 111 222', status: 'Active', created: '02 Jun 2025' },
  { id: 'U-007', name: 'Peter Njoroge', email: 'peter.njoroge@university.edu', role: 'Finance Officer', department: 'Finance Office', phone: '+254 705 341 987', status: 'Inactive', created: '11 Aug 2025' },
  { id: 'U-008', name: 'Faith Chepkemoi', email: 'faith.chepkemoi@university.edu', role: 'Admissions Officer', department: 'Registry & Admissions', phone: '+254 708 654 321', status: 'Active', created: '19 Sep 2025' },
  { id: 'U-009', name: 'John Otieno', email: 'john.otieno@university.edu', role: 'Registrar', department: 'Academic Registry', phone: '+254 716 777 888', status: 'Active', created: '05 Jan 2026' },
  { id: 'U-010', name: 'Brian Kimani', email: 'brian.kimani@university.edu', role: 'Lecturer', department: 'School of Nursing', phone: '+254 799 202 303', status: 'Inactive', created: '22 Feb 2026' },
  { id: 'U-011', name: 'Prof. Susan Mwikali', email: 'susan.mwikali@university.edu', role: 'Vice-Chancellor', department: 'Vice-Chancellor’s Office', phone: '+254 730 111 222', status: 'Active', created: '03 Apr 2026' },
  { id: 'U-012', name: 'Prof. James Mwangi', email: 'james.mwangi.hod@university.edu', role: 'Head of Department', department: 'School of Computing', phone: '+254 701 555 234', status: 'Active', created: '10 Jun 2026' },
  { id: 'U-013', name: 'Dr. Alice Wairimu', email: 'alice.wairimu.hod@university.edu', role: 'Head of Department', department: 'School of Business', phone: '+254 720 111 222', status: 'Active', created: '10 Jun 2026' },
  { id: 'U-014', name: 'Prof. Robert Kimathi', email: 'robert.kimathi@university.edu', role: 'Dean', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', phone: '+254 709 444 555', status: 'Active', created: '28 Jul 2026' },
  { id: 'U-015', name: 'Prof. Joy Muthoni', email: 'joy.muthoni@university.edu', role: 'Dean', department: 'School of Nursing', faculty: 'Faculty of Health Sciences', phone: '+254 715 808 909', status: 'Active', created: '28 Jul 2026' },
]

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

/* ------------------------------------------------------------------ */
/* Student registrations (public form → admin review)                   */
/* ------------------------------------------------------------------ */

export const seedRegistrations: StudentRegistration[] = [
  { id: 'REG-2026-0231', name: 'Amina Wanjiku', email: 'amina.wanjiku@student.university.edu', program: 'BSc. Computer Science', intake: 'September 2026', submitted: '20 Oct 2026', status: 'Approved' },
  { id: 'REG-2026-0230', name: 'Brian Otieno', email: 'brian.otieno@student.university.edu', program: 'BCom. Finance', intake: 'September 2026', submitted: '20 Oct 2026', status: 'Pending' },
  { id: 'REG-2026-0229', name: 'Cynthia Mumo', email: 'cynthia.mumo@student.university.edu', program: 'BSc. Nursing', intake: 'January 2027', submitted: '19 Oct 2026', status: 'Pending' },
  { id: 'REG-2026-0228', name: 'Daniel Kiptoo', email: 'daniel.kiptoo@student.university.edu', program: 'BSc. Agriculture', intake: 'September 2026', submitted: '18 Oct 2026', status: 'Rejected' },
  { id: 'REG-2026-0227', name: 'Esther Nyambura', email: 'esther.nyambura@student.university.edu', program: 'LLB. Law', intake: 'September 2026', submitted: '18 Oct 2026', status: 'Pending' },
  { id: 'REG-2026-0226', name: 'Felix Muchiri', email: 'felix.muchiri@student.university.edu', program: 'BSc. Computer Science', intake: 'January 2027', submitted: '17 Oct 2026', status: 'Approved' },
]

/* ------------------------------------------------------------------ */
/* Admissions applications                                              */
/* ------------------------------------------------------------------ */

export const applications = [
  { no: 'APP-2026-00418', name: 'Amina Wanjiku', gender: 'Female', program: 'BSc. Computer Science', intake: 'September', year: '2026/27', date: '18 Aug 2026', fee: 'Paid', status: 'Approved' },
  { no: 'APP-2026-00417', name: 'Daniel Otieno', gender: 'Male', program: 'BCom. Finance', intake: 'September', year: '2026/27', date: '18 Aug 2026', fee: 'Paid', status: 'Pending' },
  { no: 'APP-2026-00416', name: 'Grace Njeri', gender: 'Female', program: 'BSc. Agriculture', intake: 'September', year: '2026/27', date: '17 Aug 2026', fee: 'Paid', status: 'Under Review' },
  { no: 'APP-2026-00415', name: 'Samuel Kibet', gender: 'Male', program: 'BSc. Nursing', intake: 'January', year: '2026/27', date: '17 Aug 2026', fee: 'Pending', status: 'Pending' },
  { no: 'APP-2026-00414', name: 'Mariam Hassan', gender: 'Female', program: 'LLB. Law', intake: 'September', year: '2026/27', date: '16 Aug 2026', fee: 'Paid', status: 'Approved' },
  { no: 'APP-2026-00413', name: 'Peter Mwangi', gender: 'Male', program: 'BSc. Agriculture', intake: 'September', year: '2026/27', date: '15 Aug 2026', fee: 'Paid', status: 'Under Review' },
  { no: 'APP-2026-00412', name: 'Lucy Atieno', gender: 'Female', program: 'BCom. Finance', intake: 'January', year: '2026/27', date: '15 Aug 2026', fee: 'Pending', status: 'Approved' },
  { no: 'APP-2026-00411', name: 'Kelvin Mutinda', gender: 'Male', program: 'BSc. Computer Science', intake: 'September', year: '2026/27', date: '14 Aug 2026', fee: 'Paid', status: 'Approved' },
  { no: 'APP-2026-00410', name: 'Naomi Wangari', gender: 'Female', program: 'BSc. Nursing', intake: 'September', year: '2026/27', date: '13 Aug 2026', fee: 'Paid', status: 'Under Review' },
  { no: 'APP-2026-00409', name: 'Victor Omondi', gender: 'Male', program: 'LLB. Law', intake: 'January', year: '2026/27', date: '12 Aug 2026', fee: 'Pending', status: 'Rejected' },
  { no: 'APP-2026-00408', name: 'Joy Kavata', gender: 'Female', program: 'BCom. Finance', intake: 'September', year: '2026/27', date: '12 Aug 2026', fee: 'Paid', status: 'Approved' },
  { no: 'APP-2026-00407', name: 'Alex Barasa', gender: 'Male', program: 'BSc. Agriculture', intake: 'September', year: '2026/27', date: '11 Aug 2026', fee: 'Paid', status: 'Approved' },
]

/* ------------------------------------------------------------------ */
/* Approval workflow (Applicant → HOD → Dean → VC), mock data           */
/* ------------------------------------------------------------------ */

/** The full workflow status list, in intended sequence order. */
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

export const hodDepartment = 'School of Computing'
export const deanFaculty = 'Faculty of Science, Engineering & Technology'

export const staffDepartments = [
  'School of Computing',
  'School of Business',
  'School of Nursing',
  'School of Agriculture',
  'School of Law',
  'Registry & Admissions',
  'ICT Directorate',
]

export const staffFaculties = [
  'Faculty of Science, Engineering & Technology',
  'Faculty of Business & Economics',
  'Faculty of Health Sciences',
  'Faculty of Law',
]

export const workflowApplications: WorkflowApplication[] = [
  {
    no: 'APP-2026-00426', name: 'Joy Wanjiru', gender: 'Female', program: 'BSc. Computer Science', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', intake: 'September', year: '2026/27', submitted: '23 Oct 2026', fee: 'Paid', status: 'Pending HOD Approval',
    applicant: { dob: '02 Mar 2005', nationality: 'Kenyan', idNumber: '40112345', email: 'joy.wanjiru@student.university.edu', phone: '+254 711 402 118', address: 'P.O. Box 2211, Chuka' },
    parent: { name: 'Joseph Wanjiru', relation: 'Father', phone: '+254 722 118 449', email: 'j.wanjiru@email.com' },
    history: [{ stage: 'Applicant', action: 'Submitted', reviewer: 'Joy Wanjiru', date: '23 Oct 2026, 09:05 AM' }],
  },
  {
    no: 'APP-2026-00425', name: 'Dennis Mueke', gender: 'Male', program: 'BSc. Computer Science', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', intake: 'September', year: '2026/27', submitted: '22 Oct 2026', fee: 'Paid', status: 'Pending HOD Approval',
    applicant: { dob: '17 Jul 2004', nationality: 'Kenyan', idNumber: '39811402', email: 'dennis.mueke@student.university.edu', phone: '+254 716 905 221', address: 'P.O. Box 1180, Chuka' },
    parent: { name: 'Rose Mueke', relation: 'Mother', phone: '+254 733 205 511', email: 'rose.mueke@email.com' },
    history: [
      { stage: 'Applicant', action: 'Submitted', reviewer: 'Dennis Mueke', date: '22 Oct 2026, 02:40 PM' },
      { stage: 'HOD', action: 'Returned', reviewer: 'Prof. James Mwangi', date: '26 Oct 2026, 10:12 AM', comment: 'Certificates uploaded; the corrected application was resubmitted by the applicant and is now awaiting HOD review.' },
    ],
  },
  {
    no: 'APP-2026-00424', name: 'Lydia Karimi', gender: 'Female', program: 'BSc. Computer Science', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', intake: 'September', year: '2026/27', submitted: '21 Oct 2026', fee: 'Pending', status: 'Pending HOD Approval',
    applicant: { dob: '09 Nov 2004', nationality: 'Kenyan', idNumber: '39550771', email: 'lydia.karimi@student.university.edu', phone: '+254 705 778 190', address: 'P.O. Box 99, Meru' },
    parent: { name: 'Samuel Karimi', relation: 'Father', phone: '+254 720 664 022', email: 's.karimi@email.com' },
    history: [{ stage: 'Applicant', action: 'Submitted', reviewer: 'Lydia Karimi', date: '21 Oct 2026, 04:20 PM' }],
  },
  {
    no: 'APP-2026-00423', name: 'Collins Bett', gender: 'Male', program: 'BSc. Computer Science', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', intake: 'January', year: '2026/27', submitted: '20 Oct 2026', fee: 'Paid', status: 'Pending Dean Approval',
    applicant: { dob: '23 Jan 2005', nationality: 'Kenyan', idNumber: '40233198', email: 'collins.bett@student.university.edu', phone: '+254 712 881 336', address: 'P.O. Box 447, Kericho' },
    parent: { name: 'Esther Bett', relation: 'Mother', phone: '+254 726 003 918', email: 'esther.bett@email.com' },
    history: [
      { stage: 'Applicant', action: 'Submitted', reviewer: 'Collins Bett', date: '20 Oct 2026, 11:00 AM' },
      { stage: 'HOD', action: 'Approved', reviewer: 'Prof. James Mwangi', date: '25 Oct 2026, 09:30 AM', comment: 'Meets the entry requirements and the application file is complete. Recommended for final approval.' },
    ],
  },
  {
    no: 'APP-2026-00422', name: 'Naomi Wangari', gender: 'Female', program: 'BSc. Computer Science', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', intake: 'September', year: '2026/27', submitted: '18 Oct 2026', fee: 'Paid', status: 'Admitted',
    applicant: { dob: '05 May 2004', nationality: 'Kenyan', idNumber: '39107745', email: 'naomi.wangari@student.university.edu', phone: '+254 708 220 554', address: 'P.O. Box 72, Nyeri' },
    parent: { name: 'Paul Wangari', relation: 'Father', phone: '+254 733 664 200', email: 'p.wangari@email.com' },
    history: [
      { stage: 'Applicant', action: 'Submitted', reviewer: 'Naomi Wangari', date: '18 Oct 2026, 08:15 AM' },
      { stage: 'HOD', action: 'Approved', reviewer: 'Prof. James Mwangi', date: '22 Oct 2026, 09:05 AM', comment: 'Strong academic record; qualified for the programme.' },
      { stage: 'Dean', action: 'Approved', reviewer: 'Prof. Robert Kimathi', date: '25 Oct 2026, 11:45 AM', comment: 'Final approval granted. Application is eligible for admission processing.' },
    ],
  },
  {
    no: 'APP-2026-00421', name: 'Peter Mwangi', gender: 'Male', program: 'BSc. Computer Science', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', intake: 'September', year: '2026/27', submitted: '16 Oct 2026', fee: 'Paid', status: 'Pending VC Signature',
    applicant: { dob: '14 Feb 2005', nationality: 'Kenyan', idNumber: '40441230', email: 'peter.mwangi@student.university.edu', phone: '+254 712 345 678', address: 'P.O. Box 3310, Chuka' },
    parent: { name: 'Alice Mwangi', relation: 'Mother', phone: '+254 721 459 002', email: 'alice.mwangi@email.com' },
    history: [
      { stage: 'Applicant', action: 'Submitted', reviewer: 'Peter Mwangi', date: '16 Oct 2026, 10:42 AM' },
      { stage: 'HOD', action: 'Approved', reviewer: 'Prof. James Mwangi', date: '20 Oct 2026, 08:55 AM', comment: 'Application complete; recommend approval.' },
      { stage: 'Dean', action: 'Approved', reviewer: 'Prof. Robert Kimathi', date: '23 Oct 2026, 02:10 PM', comment: 'Final approval granted. Admission letter to be prepared.' },
    ],
  },
  {
    no: 'APP-2026-00420', name: 'Kevin Otieno', gender: 'Male', program: 'BSc. Computer Science', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', intake: 'January', year: '2026/27', submitted: '15 Oct 2026', fee: 'Pending', status: 'Rejected',
    applicant: { dob: '28 Sep 2003', nationality: 'Kenyan', idNumber: '38890221', email: 'kevin.otieno@student.university.edu', phone: '+254 714 665 210', address: 'P.O. Box 590, Kisumu' },
    parent: { name: 'Millicent Otieno', relation: 'Mother', phone: '+254 729 118 760', email: 'm.otieno@email.com' },
    history: [
      { stage: 'Applicant', action: 'Submitted', reviewer: 'Kevin Otieno', date: '15 Oct 2026, 03:25 PM' },
      { stage: 'HOD', action: 'Approved', reviewer: 'Prof. James Mwangi', date: '19 Oct 2026, 09:15 AM', comment: 'Meets requirements; forwarded to the Dean.' },
      { stage: 'Dean', action: 'Rejected', reviewer: 'Prof. Robert Kimathi', date: '21 Oct 2026, 11:05 AM', comment: 'Mean grade below the cut-off for BSc. Computer Science in the January intake.' },
    ],
  },
  {
    no: 'APP-2026-00419', name: 'Beatrice Njoki', gender: 'Female', program: 'BSc. Computer Science', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', intake: 'September', year: '2026/27', submitted: '14 Oct 2026', fee: 'Paid', status: 'Returned for Correction',
    applicant: { dob: '11 Jun 2004', nationality: 'Kenyan', idNumber: '39664112', email: 'beatrice.njoki@student.university.edu', phone: '+254 701 996 300', address: 'P.O. Box 210, Embu' },
    parent: { name: 'Grace Njoki', relation: 'Mother', phone: '+254 720 445 091', email: 'g.njoki@email.com' },
    history: [
      { stage: 'Applicant', action: 'Submitted', reviewer: 'Beatrice Njoki', date: '14 Oct 2026, 01:30 PM' },
      { stage: 'HOD', action: 'Returned', reviewer: 'Prof. James Mwangi', date: '17 Oct 2026, 10:20 AM', comment: 'The parent/guardian phone number is missing and the applicant photo must be re-uploaded.' },
    ],
  },
]

/** The signed / awaiting-signature admission letters the VC works from. */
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

export const admissionLetters: AdmissionLetter[] = [
  {
    ref: 'LTR-2026-0098', applicationNo: 'APP-2026-00421', applicant: 'Peter Mwangi', admissionNo: 'ADM-2026-00192', program: 'BSc. Computer Science', faculty: 'Faculty of Science, Engineering & Technology', intake: 'September', academicYear: '2026/27', reportingDate: '7 September 2026', feeStructure: 'KES 82,500 per academic year, payable in two instalments: 60% on registration and 40% before the second semester.', status: 'Pending VC Signature',
  },
  {
    ref: 'LTR-2026-0097', applicationNo: 'APP-2026-00412', applicant: 'Lucy Atieno', admissionNo: 'ADM-2026-00191', program: 'BCom. Finance', faculty: 'Faculty of Business & Economics', intake: 'January', academicYear: '2026/27', reportingDate: '11 January 2027', feeStructure: 'KES 78,000 per academic year, payable in two instalments: 60% on registration and 40% before the second semester.', status: 'Pending VC Signature',
  },
  {
    ref: 'LTR-2026-0095', applicationNo: 'APP-2026-00422', applicant: 'Naomi Wangari', admissionNo: 'ADM-2026-00190', program: 'BSc. Computer Science', faculty: 'Faculty of Science, Engineering & Technology', intake: 'September', academicYear: '2026/27', reportingDate: '1 September 2026', feeStructure: 'KES 82,500 per academic year, payable in two instalments: 60% on registration and 40% before the second semester.', status: 'Pending VC Signature',
  },
  {
    ref: 'LTR-2026-0094', applicationNo: 'APP-2026-00414', applicant: 'Mariam Hassan', admissionNo: 'ADM-2026-00183', program: 'LLB. Law', faculty: 'Faculty of Law', intake: 'September', academicYear: '2026/27', reportingDate: '1 September 2026', feeStructure: 'KES 86,900 per academic year, payable in two instalments: 60% on registration and 40% before the second semester.', status: 'Signed', signedDate: '22 Aug 2026, 10:15 AM', signatory: 'Prof. Susan Mwikali',
  },
  {
    ref: 'LTR-2026-0093', applicationNo: 'APP-2026-00413', applicant: 'Peter Mwangi', admissionNo: 'ADM-2026-00182', program: 'BSc. Agriculture', faculty: 'Faculty of Science, Engineering & Technology', intake: 'September', academicYear: '2026/27', reportingDate: '1 September 2026', feeStructure: 'KES 74,800 per academic year, payable in two instalments: 60% on registration and 40% before the second semester.', status: 'Signed', signedDate: '21 Aug 2026, 09:40 AM', signatory: 'Prof. Susan Mwikali',
  },
]

/** Badge tone used across the workflow statuses. */
export function workflowStatusTone(status: string): 'green' | 'amber' | 'red' | 'neutral' | 'blue' {
  if (status === 'Approved' || status === 'Admitted' || status === 'Signed') return 'green'
  if (status === 'Rejected') return 'red'
  if (status === 'Returned for Correction') return 'blue'
  if (status === 'Draft') return 'neutral'
  return 'amber'
}

/* ------------------------------------------------------------------ */
/* Academic structure: programs, units, lecturers, years & semesters    */
/* ------------------------------------------------------------------ */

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

export const programs: Program[] = [
  { code: 'BSCS', name: 'BSc. Computer Science', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', level: 'Undergraduate', duration: '4 years', capacity: 350, enrolled: 312, status: 'Active' },
  { code: 'BSIT', name: 'BSc. Information Technology', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', level: 'Undergraduate', duration: '4 years', capacity: 280, enrolled: 246, status: 'Active' },
  { code: 'BSSE', name: 'BSc. Software Engineering', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', level: 'Undergraduate', duration: '4 years', capacity: 180, enrolled: 151, status: 'Active' },
  { code: 'BSDS', name: 'BSc. Data Science', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', level: 'Undergraduate', duration: '4 years', capacity: 120, enrolled: 87, status: 'Active' },
  { code: 'BCOF', name: 'BCom. Finance', department: 'School of Business', faculty: 'Faculty of Business & Economics', level: 'Undergraduate', duration: '4 years', capacity: 300, enrolled: 264, status: 'Active' },
  { code: 'BCOM', name: 'BCom. Marketing', department: 'School of Business', faculty: 'Faculty of Business & Economics', level: 'Undergraduate', duration: '4 years', capacity: 220, enrolled: 178, status: 'Active' },
  { code: 'BECO', name: 'BSc. Economics & Statistics', department: 'School of Business', faculty: 'Faculty of Business & Economics', level: 'Undergraduate', duration: '4 years', capacity: 160, enrolled: 132, status: 'Active' },
  { code: 'BSN', name: 'BSc. Nursing', department: 'School of Nursing', faculty: 'Faculty of Health Sciences', level: 'Undergraduate', duration: '4 years', capacity: 200, enrolled: 188, status: 'Active' },
  { code: 'BSPH', name: 'BSc. Public Health', department: 'School of Nursing', faculty: 'Faculty of Health Sciences', level: 'Undergraduate', duration: '4 years', capacity: 140, enrolled: 96, status: 'Active' },
  { code: 'BSAG', name: 'BSc. Agriculture', department: 'School of Agriculture', faculty: 'Faculty of Science, Engineering & Technology', level: 'Undergraduate', duration: '4 years', capacity: 190, enrolled: 154, status: 'Active' },
  { code: 'BSAB', name: 'BSc. Agribusiness', department: 'School of Agriculture', faculty: 'Faculty of Science, Engineering & Technology', level: 'Undergraduate', duration: '4 years', capacity: 130, enrolled: 98, status: 'Active' },
  { code: 'LLB', name: 'LLB. Law', department: 'School of Law', faculty: 'Faculty of Law', level: 'Undergraduate', duration: '4 years', capacity: 150, enrolled: 121, status: 'Active' },
]

/** Program name → offering department (shared mapping used for scoping). */
export function programToDepartment(program: string): string {
  return programs.find((p) => p.name === program)?.department ?? 'School of Computing'
}

/** Department → parent faculty (shared mapping used for scoping). */
export function departmentToFaculty(department: string): string {
  const match = programs.find((p) => p.department === department)
  return match?.faculty ?? deanFaculty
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

export const lecturers: Lecturer[] = [
  { staffNo: 'LEC-001', name: 'Prof. James Mwangi', gender: 'Male', email: 'james.mwangi@chuka.ac.ke', phone: '+254 701 555 234', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', designation: 'Professor', unitsAssigned: 4, studentsTaught: 312, status: 'Active' },
  { staffNo: 'LEC-002', name: 'Dr. Samuel Kirui', gender: 'Male', email: 'samuel.kirui@chuka.ac.ke', phone: '+254 722 445 901', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', designation: 'Senior Lecturer', unitsAssigned: 3, studentsTaught: 218, status: 'Active' },
  { staffNo: 'LEC-003', name: 'Dr. Grace Njambi', gender: 'Female', email: 'grace.njambi@chuka.ac.ke', phone: '+254 733 210 456', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', designation: 'Associate Professor', unitsAssigned: 3, studentsTaught: 205, status: 'Active' },
  { staffNo: 'LEC-004', name: 'Mr. Peter Kariuki', gender: 'Male', email: 'peter.kariuki@chuka.ac.ke', phone: '+254 711 908 332', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', designation: 'Lecturer', unitsAssigned: 3, studentsTaught: 189, status: 'Active' },
  { staffNo: 'LEC-005', name: 'Ms. Teresia Wambui', gender: 'Female', email: 'teresia.wambui@chuka.ac.ke', phone: '+254 705 664 221', department: 'School of Computing', faculty: 'Faculty of Science, Engineering & Technology', designation: 'Assistant Lecturer', unitsAssigned: 2, studentsTaught: 104, status: 'Active' },
  { staffNo: 'LEC-006', name: 'Dr. Alice Wairimu', gender: 'Female', email: 'alice.wairimu@chuka.ac.ke', phone: '+254 720 111 222', department: 'School of Business', faculty: 'Faculty of Business & Economics', designation: 'Senior Lecturer', unitsAssigned: 3, studentsTaught: 231, status: 'Active' },
  { staffNo: 'LEC-007', name: 'Prof. Daniel Kimenyi', gender: 'Male', email: 'daniel.kimenyi@chuka.ac.ke', phone: '+254 726 335 004', department: 'School of Business', faculty: 'Faculty of Business & Economics', designation: 'Professor', unitsAssigned: 3, studentsTaught: 275, status: 'Active' },
  { staffNo: 'LEC-008', name: 'Ms. Caroline Muoki', gender: 'Female', email: 'caroline.muoki@chuka.ac.ke', phone: '+254 708 712 933', department: 'School of Business', faculty: 'Faculty of Business & Economics', designation: 'Lecturer', unitsAssigned: 2, studentsTaught: 148, status: 'Active' },
  { staffNo: 'LEC-009', name: 'Mr. Brian Kimani', gender: 'Male', email: 'brian.kimani@chuka.ac.ke', phone: '+254 799 202 303', department: 'School of Business', faculty: 'Faculty of Business & Economics', designation: 'Assistant Lecturer', unitsAssigned: 2, studentsTaught: 97, status: 'Inactive' },
  { staffNo: 'LEC-010', name: 'Dr. Phyllis Wanjiru', gender: 'Female', email: 'phyllis.wanjiru@chuka.ac.ke', phone: '+254 714 056 778', department: 'School of Nursing', faculty: 'Faculty of Health Sciences', designation: 'Associate Professor', unitsAssigned: 3, studentsTaught: 188, status: 'Active' },
  { staffNo: 'LEC-011', name: 'Mr. Joseph Kiptoo', gender: 'Male', email: 'joseph.kiptoo@chuka.ac.ke', phone: '+254 702 881 561', department: 'School of Nursing', faculty: 'Faculty of Health Sciences', designation: 'Lecturer', unitsAssigned: 2, studentsTaught: 162, status: 'Active' },
  { staffNo: 'LEC-012', name: 'Ms. Rahab Nyaga', gender: 'Female', email: 'rahab.nyaga@chuka.ac.ke', phone: '+254 717 300 441', department: 'School of Nursing', faculty: 'Faculty of Health Sciences', designation: 'Lecturer', unitsAssigned: 2, studentsTaught: 121, status: 'Active' },
  { staffNo: 'LEC-013', name: 'Dr. Hillary Mutua', gender: 'Male', email: 'hillary.mutua@chuka.ac.ke', phone: '+254 721 622 090', department: 'School of Agriculture', faculty: 'Faculty of Science, Engineering & Technology', designation: 'Senior Lecturer', unitsAssigned: 3, studentsTaught: 154, status: 'Active' },
  { staffNo: 'LEC-014', name: 'Ms. Sylvia Kagenda', gender: 'Female', email: 'sylvia.kagenda@chuka.ac.ke', phone: '+254 710 455 216', department: 'School of Agriculture', faculty: 'Faculty of Science, Engineering & Technology', designation: 'Lecturer', unitsAssigned: 2, studentsTaught: 118, status: 'Active' },
  { staffNo: 'LEC-015', name: 'Mr. Amos Mutinda', gender: 'Male', email: 'amos.mutinda@chuka.ac.ke', phone: '+254 719 344 087', department: 'School of Agriculture', faculty: 'Faculty of Science, Engineering & Technology', designation: 'Assistant Lecturer', unitsAssigned: 2, studentsTaught: 90, status: 'Active' },
  { staffNo: 'LEC-016', name: 'Dr. Nduta Kamau', gender: 'Female', email: 'nduta.kamau@chuka.ac.ke', phone: '+254 723 901 155', department: 'School of Law', faculty: 'Faculty of Law', designation: 'Lecturer', unitsAssigned: 3, studentsTaught: 121, status: 'Active' },
  { staffNo: 'LEC-017', name: 'Mr. Charles Amadi', gender: 'Male', email: 'charles.amadi@chuka.ac.ke', phone: '+254 729 511 342', department: 'School of Law', faculty: 'Faculty of Law', designation: 'Senior Lecturer', unitsAssigned: 2, studentsTaught: 110, status: 'Active' },
  { staffNo: 'LEC-018', name: 'Ms. Rosalind Muthoni', gender: 'Female', email: 'rosalind.muthoni@chuka.ac.ke', phone: '+254 730 220 914', department: 'School of Law', faculty: 'Faculty of Law', designation: 'Assistant Lecturer', unitsAssigned: 2, studentsTaught: 74, status: 'Inactive' },
]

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

const unitSeed: Array<[string, string, string, string, number, 1 | 2, number]> = [
  // [code, title, program, lecturer staffNo, credit, semester, yearOfStudy]
  ['CSC 1101', 'Introduction to Programming', 'BSc. Computer Science', 'LEC-004', 3, 1, 1],
  ['CSC 1102', 'Discrete Mathematics', 'BSc. Computer Science', 'LEC-005', 3, 1, 1],
  ['CSC 2204', 'Database Systems', 'BSc. Computer Science', 'LEC-002', 3, 1, 2],
  ['CSC 2205', 'Operating Systems', 'BSc. Computer Science', 'LEC-003', 2, 1, 2],
  ['CSC 3101', 'Data Structures & Algorithms', 'BSc. Computer Science', 'LEC-001', 3, 1, 3],
  ['CSC 3102', 'Computer Networks', 'BSc. Computer Science', 'LEC-002', 3, 1, 3],
  ['CSC 4202', 'Distributed Systems', 'BSc. Computer Science', 'LEC-001', 3, 1, 4],
  ['CSC 4203', 'Machine Learning', 'BSc. Computer Science', 'LEC-003', 3, 1, 4],
  ['ITE 1201', 'Fundamentals of IT', 'BSc. Information Technology', 'LEC-004', 3, 1, 1],
  ['ITE 2202', 'Web Application Development', 'BSc. Information Technology', 'LEC-005', 3, 1, 2],
  ['ITE 3203', 'Network Administration', 'BSc. Information Technology', 'LEC-002', 3, 1, 3],
  ['ITE 4204', 'IT Project Management', 'BSc. Information Technology', 'LEC-005', 2, 1, 4],
  ['SWE 2101', 'Principles of Software Engineering', 'BSc. Software Engineering', 'LEC-002', 3, 1, 2],
  ['SWE 3202', 'Software Design & Architecture', 'BSc. Software Engineering', 'LEC-001', 3, 1, 3],
  ['SWE 4203', 'Software Quality Assurance', 'BSc. Software Engineering', 'LEC-003', 2, 1, 4],
  ['DSA 1101', 'Foundations of Data Science', 'BSc. Data Science', 'LEC-003', 3, 1, 1],
  ['DSA 2202', 'Statistical Computing', 'BSc. Data Science', 'LEC-005', 3, 1, 2],
  ['DSA 3203', 'Data Visualisation', 'BSc. Data Science', 'LEC-004', 3, 1, 3],
  ['BCF 1101', 'Principles of Accounting', 'BCom. Finance', 'LEC-006', 3, 1, 1],
  ['BCF 2202', 'Corporate Finance', 'BCom. Finance', 'LEC-007', 3, 1, 2],
  ['BCF 3203', 'Investment Analysis', 'BCom. Finance', 'LEC-007', 3, 1, 3],
  ['BCM 1101', 'Principles of Marketing', 'BCom. Marketing', 'LEC-008', 3, 1, 1],
  ['BCM 2202', 'Consumer Behaviour', 'BCom. Marketing', 'LEC-006', 3, 1, 2],
  ['BCM 3203', 'Strategic Marketing', 'BCom. Marketing', 'LEC-009', 3, 1, 3],
  ['BES 1101', 'Microeconomics', 'BSc. Economics & Statistics', 'LEC-007', 3, 1, 1],
  ['BES 2202', 'Statistical Inference', 'BSc. Economics & Statistics', 'LEC-008', 3, 1, 2],
  ['BES 3203', 'Econometrics', 'BSc. Economics & Statistics', 'LEC-009', 3, 1, 3],
  ['NSC 1101', 'Human Anatomy & Physiology', 'BSc. Nursing', 'LEC-010', 3, 1, 1],
  ['NSC 2202', 'Fundamentals of Nursing', 'BSc. Nursing', 'LEC-011', 3, 1, 2],
  ['NSC 3203', 'Community Health Nursing', 'BSc. Nursing', 'LEC-012', 3, 1, 3],
  ['NSC 4204', 'Nursing Research', 'BSc. Nursing', 'LEC-010', 2, 1, 4],
  ['PHC 1101', 'Introduction to Public Health', 'BSc. Public Health', 'LEC-012', 3, 1, 1],
  ['PHC 2202', 'Epidemiology', 'BSc. Public Health', 'LEC-011', 3, 1, 2],
  ['AGR 1101', 'Principles of Crop Production', 'BSc. Agriculture', 'LEC-013', 3, 1, 1],
  ['AGR 2202', 'Soil Science', 'BSc. Agriculture', 'LEC-014', 3, 1, 2],
  ['AGR 3203', 'Crop Protection', 'BSc. Agriculture', 'LEC-015', 3, 1, 3],
  ['AGB 1101', 'Introduction to Agribusiness', 'BSc. Agribusiness', 'LEC-014', 3, 1, 1],
  ['AGB 2202', 'Agricultural Marketing', 'BSc. Agribusiness', 'LEC-013', 3, 1, 2],
  ['AGB 3203', 'Farm Management', 'BSc. Agribusiness', 'LEC-015', 3, 1, 3],
  ['LLB 1101', 'Legal Systems & Methods', 'LLB. Law', 'LEC-016', 3, 1, 1],
  ['LLB 2202', 'Law of Contracts', 'LLB. Law', 'LEC-017', 3, 1, 2],
  ['LLB 3203', 'Land Law', 'LLB. Law', 'LEC-018', 3, 1, 3],
]

const lecturerName = (staffNo: string) => lecturers.find((l) => l.staffNo === staffNo)?.name ?? 'TBA'

export const units: Unit[] = unitSeed.map(([code, title, program, staffNo, credit, semester, yearOfStudy], i) => {
  const lecturer = lecturerName(staffNo)
  const capacity = [60, 80, 100, 130][i % 4]
  return {
    code, title, credit, program, lecturer, semester, yearOfStudy,
    department: programToDepartment(program),
    capacity,
    enrolled: Math.min(capacity, 18 + ((i * 13) % capacity)),
    status: i === 17 ? 'Inactive' : 'Active',
  }
})

export const academicYears = [
  { year: '2026/27', starts: 'Sept 2026', ends: 'Aug 2027', semesters: 2, intakes: 'September / January', status: 'Current' },
  { year: '2025/26', starts: 'Sept 2025', ends: 'Aug 2026', semesters: 2, intakes: 'September / January', status: 'Completed' },
  { year: '2024/25', starts: 'Sept 2024', ends: 'Aug 2025', semesters: 2, intakes: 'September / January', status: 'Archived' },
  { year: '2027/28', starts: 'Sept 2027', ends: 'Aug 2028', semesters: 2, intakes: 'September / January', status: 'Planned' },
]

export const semesterTerms = [
  { term: 'Sem 1 · 2026/27', starts: '02 Sep 2026', ends: '20 Dec 2026', registrationCloses: '30 Oct 2026', status: 'Open' },
  { term: 'Sem 2 · 2026/27', starts: '11 Jan 2027', ends: '30 May 2027', registrationCloses: '24 Feb 2027', status: 'Scheduled' },
  { term: 'Sem 1 · 2025/26', starts: '03 Sep 2025', ends: '21 Dec 2025', registrationCloses: '26 Sep 2025', status: 'Closed' },
  { term: 'Sem 2 · 2025/26', starts: '12 Jan 2026', ends: '31 May 2026', registrationCloses: '20 Feb 2026', status: 'Closed' },
]

/* ------------------------------------------------------------------ */
/* Students (admitted records) — deterministic generated dataset        */
/* ------------------------------------------------------------------ */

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

const FEMALE_NAMES = [
  'Amina', 'Naomi', 'Joy', 'Lydia', 'Grace', 'Cynthia', 'Esther', 'Faith', 'Mercy', 'Beatrice',
  'Lucy', 'Mariam', 'Wanjiku', 'Njeri', 'Wambui', 'Chebet', 'Kavata', 'Purity', 'Caroline', 'Sharon',
  'Doreen', 'Millicent', 'Phyllis', 'Rahab', 'Sylvia', 'Rosalind', 'Teresia', 'Halima', 'Zawadi', 'Gladys',
]
const MALE_NAMES = [
  'Daniel', 'Samuel', 'Peter', 'Kelvin', 'Victor', 'Alex', 'Dennis', 'Collins', 'Brian', 'Felix',
  'John', 'Kevin', 'Emmanuel', 'Elijah', 'Joseph', 'Paul', 'Timothy', 'Stephen', 'Martin', 'Isaac',
  'Amos', 'Charles', 'Boniface', 'Gideon', 'Nicholas', 'Hosea', 'Caleb', 'Patrick', 'Fredrick', 'Mutinda',
]
const SURNAMES = [
  'Wanjiku', 'Otieno', 'Mwangi', 'Karanja', 'Kibet', 'Njoroge', 'Mutinda', 'Atieno', 'Barasa',
  'Chepkemoi', 'Kimani', 'Mumo', 'Mueke', 'Bett', 'Kiptoo', 'Hassan', 'Njoki', 'Muchiri', 'Omondi',
  'Kamau', 'Momanyi', 'Korir', 'Maina', 'Ndegwa', 'Ochieng', 'Kilonzo', 'Ndungu', 'Abdi', 'Wafula',
  'Kariuki', 'Mokua', 'Ngugi', 'Simiyu', 'Rotich', 'Kirui', 'Nyaga', 'Muoki', 'Kagenda', 'Mutua', 'Amadi',
]

const pick = <T,>(list: readonly T[], i: number): T => list[i % list.length]

const STUDENT_COUNT = 72

export const students: Student[] = Array.from({ length: STUDENT_COUNT }, (_, i) => {
  const gender = i % 2 === 0 ? 'Female' : 'Male'
  const first = pick(i % 2 === 0 ? FEMALE_NAMES : MALE_NAMES, i * 3 + Math.floor(i / 4))
  const surname = pick(SURNAMES, i * 7 + 3)
  const slug = `${first}.${surname}`.toLowerCase()
  const program = pick(programs, i * 5 + 1).name
  const year = i % 7 === 6 ? '2025/26' : '2026/27'
  const status: Student['admissionStatus'] = i % 19 === 4 ? 'Deferred' : i % 23 === 11 ? 'Completed' : 'Active'
  const registration: Student['registration'] = i % 11 === 3 ? 'Pending' : i % 17 === 8 ? 'Not Registered' : 'Registered'
  const day = ((i * 3) % 22) + 2
  return {
    admission: `ADM-2026-${String(192 - i).padStart(3, '0')}`,
    name: `${first} ${surname}`,
    gender,
    email: `${slug}@student.chuka.ac.ke`,
    phone: `+254 7${(20 + (i % 70)).toString().padStart(2, '0')} ${((100 + i * 17) % 900).toString().padStart(3, '0')} ${((300 + i * 41) % 900).toString().padStart(3, '0')}`,
    program,
    year,
    yearOfStudy: (i % 4) + 1,
    semester: ((i % 2) + 1) as 1 | 2,
    intake: i % 7 === 6 ? 'January 2026' : 'September 2026',
    date: `${String(day).padStart(2, '0')} ${pick(['Aug', 'Sep', 'Oct'], i)} 2026`,
    admissionStatus: status,
    registration,
  }
}).map((s) => ({
  ...s,
  department: programToDepartment(s.program),
  faculty: departmentToFaculty(programToDepartment(s.program)),
}))

/* ------------------------------------------------------------------ */
/* Registrations: semester registration + unit registration             */
/* ------------------------------------------------------------------ */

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

export const semesterRegistrations: SemesterRegistration[] = students.map((s, i) => {
  const status: SemesterRegistration['status'] =
    s.registration === 'Registered' ? 'Approved' : s.registration === 'Pending' ? 'Pending' : i % 13 === 9 ? 'Rejected' : s.admissionStatus === 'Deferred' ? 'Deferred' : 'Pending'
  const day = ((i * 5) % 26) + 1
  return {
    ref: `SRG-${s.year.slice(0, 4)}-${String(400 + i)}`,
    admission: s.admission,
    name: s.name,
    program: s.program,
    department: s.department,
    academicYear: s.year,
    semester: s.semester,
    units: (i % 5) + 5,
    submitted: `${String(day).padStart(2, '0')} Oct 2026`,
    status,
  }
})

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

export const unitRegistrations: UnitRegistration[] = Array.from({ length: 84 }, (_, i) => {
  const s = students[i % students.length]
  const u = units[i % units.length]
  const status: UnitRegistration['status'] = i % 9 === 4 ? 'Pending' : i % 17 === 11 ? 'Rejected' : 'Approved'
  return {
    ref: `URG-2026-${String(700 + i)}`,
    admission: s.admission,
    name: s.name,
    unit: u.code,
    unitTitle: u.title,
    program: s.program,
    department: s.department,
    academicYear: s.year,
    date: `${String(((i * 2) % 26) + 1).padStart(2, '0')} Oct 2026`,
    status,
  }
})

/* ------------------------------------------------------------------ */
/* Finance: charges, payments, balances (50% fee threshold)             */
/* ------------------------------------------------------------------ */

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

const CHARGE_TYPES: Array<[string, number]> = [
  ['Semester fee', 41_250],
  ['Registration fee', 1_500],
  ['Examination fee', 2_400],
  ['Library fee', 1_200],
  ['Hostel fee', 9_000],
  ['Student union fee', 850],
  ['Caution money', 1_000],
  ['ID card fee', 600],
]

export const studentCharges: StudentCharge[] = Array.from({ length: 34 }, (_, i) => {
  const s = students[(i * 5) % students.length]
  const [charge, amount] = CHARGE_TYPES[i % CHARGE_TYPES.length]
  return {
    ref: `CHG-2026-${String(300 + i)}`,
    admission: s.admission,
    name: s.name,
    program: s.program,
    department: s.department,
    charge,
    semester: `Sem ${s.semester} · ${s.year}`,
    amount,
    date: `${String(((i * 3) % 26) + 1).padStart(2, '0')} Oct 2026`,
    status: i % 10 === 6 ? 'Pending' : 'Posted',
  }
})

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

export const feePayments: FeePayment[] = Array.from({ length: 46 }, (_, i) => {
  const s = students[(i * 3 + 1) % students.length]
  const methods: FeePayment['method'][] = ['M-Pesa', 'Bank transfer', 'Card', 'Cheque']
  const status: FeePayment['status'] = i % 12 === 5 ? 'Open' : i % 15 === 9 ? 'Pending' : 'Paid'
  const amount = [8_200, 12_500, 21_250, 41_250, 5_600, 35_000][i % 6]
  return {
    ref: `PAY-2026-${String(1990 - i)}`,
    admission: s.admission,
    name: s.name,
    program: s.program,
    department: s.department,
    detail: i % 4 === 0 ? 'Hostel & utility charges' : `Semester fee · ${s.program}`,
    amount,
    method: methods[i % 4],
    date: `${String(((i * 2 + 6) % 26) + 1).padStart(2, '0')} Oct 2026`,
    status,
  }
})

export const feeTransactions = feePayments.slice(0, 6).map((p) => ({
  ref: p.ref, student: p.name, detail: p.detail, amount: `KES ${p.amount.toLocaleString('en-US')}`, method: p.method, date: p.date, status: p.status === 'Paid' ? 'Paid' : 'Open',
}))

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

export const feeBalances: FeeBalance[] = students.map((s, i) => {
  const perProgram: Record<string, number> = {
    'BSc. Computer Science': 41_250,
    'BSc. Information Technology': 39_500,
    'BSc. Software Engineering': 41_000,
    'BSc. Data Science': 41_000,
    'BCom. Finance': 39_000,
    'BCom. Marketing': 38_500,
    'BSc. Economics & Statistics': 38_000,
    'BSc. Nursing': 43_450,
    'BSc. Public Health': 40_900,
    'BSc. Agriculture': 37_400,
    'BSc. Agribusiness': 37_000,
    'LLB. Law': 43_450,
  }
  const invoiced = perProgram[s.program] ?? 40_000
  const rawPct = ((i * 53 + 17) % 118) // deterministic spread across the band
  const realPct = Math.min(rawPct, 100)
  const paid = Math.round(invoiced * realPct / 100)
  return {
    admission: s.admission,
    name: s.name,
    program: s.program,
    department: s.department,
    semester: `Sem ${s.semester} · ${s.year}`,
    invoiced,
    paid,
    balance: invoiced - paid,
    percentPaid: realPct,
    threshold: 50,
    thresholdMet: realPct >= 50,
  }
})

/** The 50% fee-payment threshold required before full registration approval. */
export const FEE_THRESHOLD_PERCENT = 50

/* ------------------------------------------------------------------ */
/* Legacy finance feed (finance dashboard) + lecturer courses           */
/* ------------------------------------------------------------------ */

export const lecturerCourses = [
  { code: 'CSC 3101', title: 'Data Structures & Algorithms', students: 64, units: 3, semester: 'Sept 2026 · Year 3, Sem 1' },
  { code: 'CSC 4202', title: 'Distributed Systems', students: 41, units: 3, semester: 'Sept 2026 · Year 4, Sem 1' },
  { code: 'CSC 2204', title: 'Database Systems', students: 78, units: 2, semester: 'Sept 2026 · Year 2, Sem 1' },
  { code: 'CSC 1101', title: 'Introduction to Programming', students: 129, units: 3, semester: 'Sept 2026 · Year 1, Sem 1' },
]

/* ------------------------------------------------------------------ */
/* System activity feed (administrator dashboard)                       */
/* ------------------------------------------------------------------ */

export const systemActivity = [
  { id: 'A1', title: 'Mercy Wambui approved APP-2026-00418', meta: 'Admissions · 26 Oct 2026, 09:14 AM' },
  { id: 'A2', title: 'Esther Mumo recorded payment PAY-2026-1942', meta: 'Finance · 26 Oct 2026, 08:52 AM' },
  { id: 'A3', title: 'New staff account created for John Otieno', meta: 'Administration · 25 Oct 2026, 04:31 PM' },
  { id: 'A4', title: 'Student registration REG-2026-0231 approved', meta: 'Administration · 25 Oct 2026, 11:20 AM' },
  { id: 'A5', title: 'Semester registration opened for 2026/27', meta: 'Registry · 24 Oct 2026, 10:00 AM' },
  { id: 'A6', title: 'Two-factor authentication enabled for David Karanja', meta: 'Security · 24 Oct 2026, 09:05 AM' },
]
