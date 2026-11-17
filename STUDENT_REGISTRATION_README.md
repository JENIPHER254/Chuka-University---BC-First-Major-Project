# Student Registration Process

This guide describes the complete student admission and registration flow for the Chuka University portal.

## 1. Business Central administrator setup

Before accepting applications, an administrator should:

1. Open **University Setup** in Business Central.
2. Select **Create Default Number Series**.
3. Confirm that **Application No. Series** is populated, normally with `CHUAPP`.
4. Confirm that **Admission No. Series** and **Registration No. Series** are populated.
5. Configure the customer posting groups before approving an application into a student.
6. Create at least one active academic year and one unblocked programme.
7. Confirm that the API service is running and that Business Central connectivity passes the read-only probe.

If the portal reports a Business Central setup error, complete these steps before asking the applicant to retry.

## 2. Student creates an account and submits an application

1. Open the portal and select **Create account** or go to `/register`.
2. On **Account**, enter the student's full name, email address, password, and matching confirmation.
3. Select **Next**.
4. On **Personal**, enter first name, last name, date of birth, gender, nationality, and national ID or passport number.
5. Select **Next**.
6. On **Contact**, enter the phone number, residential address, and next-of-kin name and phone number.
7. Select **Next**.
8. On **Programme**, select an unblocked programme and academic year. Select the intake shown by the portal.
9. Select **Next**.
10. On **Documents**, select PDF, JPG, or PNG files up to 5MB each. The selected files remain visible on the review step.
11. Review the details.
12. Select **Submit** once the information is correct.

The API creates a **Draft** application and a student portal account. The applicant follows the emailed setup link to choose a password and can then sign in, even while the application is still being reviewed. Passwords are stored as hashes and are never returned in the response.

## 3. Admissions processing

1. An admissions officer signs in and opens **Applications**.
2. Verify the applicant's personal details, programme, academic year, and supporting documents.
3. Open the application popup. A System Administrator records the payment code, payment date, and amount, then selects **Payment confirmed**.
4. Select **Submit application for review** after the fee status changes to Paid.
5. The Head of Department reviews the application and approves or rejects it with comments.
6. The Dean reviews the HOD-approved application and approves or rejects it with comments.

Rejected applications remain available with their rejection reason. A rejected applicant must follow the admissions office's correction and resubmission instructions.

## 4. Admission and student account activation

When the Dean approves an application:

1. Business Central creates the student admission record and linked Customer.
2. The application receives an admission/student number.
3. Admissions or the Registrar verifies the student's portal account; it is activated when the admission letter is signed.
4. The student signs in using the email and password chosen during application.

The student can sign in while the application is pending, but cannot access academic records until the account is active.

## 5. Semester and unit registration

1. The Registrar creates or confirms the active semester.
2. The Registrar opens a semester registration for the admitted student.
3. Units are added to the open registration.
4. The system checks the programme, stage, duplicate units, and payment threshold.
5. The Registrar commits the registration.
6. Finance can generate the student invoice and later process eligible credit memos when a unit is dropped.

## Troubleshooting

- **“Please complete the highlighted fields before continuing”**: complete the fields marked with `*`; the wizard validates each step before moving forward.
- **No programmes or academic years appear**: confirm Business Central contains active records and retry after checking the API health endpoint.
- **“Application No. Series must have a value”**: open University Setup and run **Create Default Number Series**.
- **“The API hit an unexpected error”**: keep the request ID, check the API log, and confirm the `portalUsers` Business Central API page and portal-management codeunit are published.
- **Duplicate application**: the same email/identity cannot create another application for the same academic year; contact Admissions if the previous application was submitted incorrectly.

## Services involved

- Frontend: `/register`
- Public catalogue: `GET /api/v1/public/programmes` and `GET /api/v1/public/academic-years`
- Application submission: `POST /api/v1/public/applications`
- Staff application workflow: `/api/v1/applications`
- Semester registration: `/api/v1/registrations`
