/**
 * UI-only demo data for the prototype. Nothing here touches an API or
 * a database; pages import directly and manage state locally.
 */

export type StaffUser = {
  id: string
  name: string
  email: string
  role: string
  department: string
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
]

export const staffRoles = ['System Administrator', 'Admissions Officer', 'Registrar', 'Finance Officer', 'Lecturer']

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
