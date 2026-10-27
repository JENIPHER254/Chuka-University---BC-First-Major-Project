/**
 * UI-only demo data for the prototype. Nothing here touches an API or
 * a database; pages import directly and manage state locally.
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
/* Approval workflow (HOD → Dean → VC), mock data for the new roles       */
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

export const students = [
  { admission: 'ADM-2026-00184', name: 'Amina Wanjiku', gender: 'Female', program: 'BSc. Computer Science', year: '2026/27', date: '21 Aug 2026', status: 'Active' },
  { admission: 'ADM-2026-00183', name: 'Mariam Hassan', gender: 'Female', program: 'LLB. Law', year: '2026/27', date: '20 Aug 2026', status: 'Active' },
  { admission: 'ADM-2026-00182', name: 'Peter Mwangi', gender: 'Male', program: 'BSc. Agriculture', year: '2026/27', date: '20 Aug 2026', status: 'Active' },
  { admission: 'ADM-2026-00181', name: 'Lucy Atieno', gender: 'Female', program: 'BCom. Finance', year: '2026/27', date: '19 Aug 2026', status: 'Active' },
  { admission: 'ADM-2026-00180', name: 'Kelvin Mutinda', gender: 'Male', program: 'BSc. Computer Science', year: '2026/27', date: '19 Aug 2026', status: 'Active' },
  { admission: 'ADM-2026-00179', name: 'Naomi Wangari', gender: 'Female', program: 'BSc. Nursing', year: '2026/27', date: '18 Aug 2026', status: 'Active' },
  { admission: 'ADM-2026-00178', name: 'Joy Kavata', gender: 'Female', program: 'BCom. Finance', year: '2026/27', date: '17 Aug 2026', status: 'Active' },
  { admission: 'ADM-2026-00177', name: 'Alex Barasa', gender: 'Male', program: 'BSc. Agriculture', year: '2026/27', date: '16 Aug 2026', status: 'Deferred' },
  { admission: 'ADM-2026-00176', name: 'Grace Njeri', gender: 'Female', program: 'BSc. Nursing', year: '2025/26', date: '04 Feb 2026', status: 'Active' },
  { admission: 'ADM-2026-00175', name: 'Samuel Kibet', gender: 'Male', program: 'BCom. Finance', year: '2025/26', date: '03 Feb 2026', status: 'Active' },
]

/* ------------------------------------------------------------------ */
/* Finance                                                              */
/* ------------------------------------------------------------------ */

export const feeTransactions = [
  { ref: 'PAY-2026-1942', student: 'Amina Wanjiku', detail: 'Semester fee · BSc. Computer Science', amount: 'KES 82,500', method: 'M-Pesa', date: '21 Oct 2026', status: 'Paid' },
  { ref: 'PAY-2026-1941', student: 'Peter Mwangi', detail: 'Hostel & utility charges', amount: 'KES 18,000', method: 'Bank transfer', date: '21 Oct 2026', status: 'Paid' },
  { ref: 'PAY-2026-1940', student: 'Lucy Atieno', detail: 'Partial payment · BCom. Finance', amount: 'KES 35,000', method: 'M-Pesa', date: '20 Oct 2026', status: 'Paid' },
  { ref: 'PAY-2026-1939', student: 'Samuel Kibet', detail: 'Fee statement query raised', amount: 'KES 0', method: '—', date: '20 Oct 2026', status: 'Open' },
  { ref: 'PAY-2026-1938', student: 'Naomi Wangari', detail: 'Unit registration fee', amount: 'KES 6,200', method: 'Card', date: '19 Oct 2026', status: 'Paid' },
  { ref: 'PAY-2026-1937', student: 'Alex Barasa', detail: 'Semester fee · BSc. Agriculture', amount: 'KES 74,800', method: 'Bank transfer', date: '19 Oct 2026', status: 'Paid' },
]

/* ------------------------------------------------------------------ */
/* Lecturer academic data                                               */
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
