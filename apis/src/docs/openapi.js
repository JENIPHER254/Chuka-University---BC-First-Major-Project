import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';

/**
 * Swagger/OpenAPI documentation.
 *
 * Two rules keep the documentation honest:
 *  - Every documented endpoint exists (the spec is written beside the code that
 *    implements it, and integration tests hit the same paths).
 *  - Every endpoint records the AL object it delegates to, so a reviewer can see
 *    which Business Central capability is really behind it.
 *
 * Served at /docs (Swagger UI) and /docs/openapi.json (raw).
 * Coverage: /health plus the read-only academic, admissions, students, charges and
 * billing endpoints. Write operations are added as they are implemented.
 */

const errorEnvelope = {
  type: 'object',
  required: ['success', 'error'],
  properties: {
    success: { type: 'boolean', enum: [false] },
    error: {
      type: 'object',
      required: ['code', 'message'],
      properties: {
        code: {
          type: 'string',
          example: 'VALIDATION_ERROR',
          description:
            'VALIDATION_ERROR | NOT_FOUND | CONFLICT | BC_AUTH_FAILED | BC_AUTH_HANDSHAKE_FAILED | BC_OPERATION_NOT_FOUND | BC_UNAVAILABLE | BC_RATE_LIMITED | BC_TIMEOUT | BC_NOT_CONFIGURED | BC_INVALID_RESPONSE | INTERNAL_ERROR',
        },
        message: { type: 'string' },
        details: { description: 'Field-level details for validation errors (4xx only)' },
        requestId: { type: 'string', description: 'Correlates with the server log' },
      },
    },
  },
};

const pageMeta = {
  type: 'object',
  properties: {
    top: { type: 'integer', example: 50 },
    skip: { type: 'integer', example: 0 },
    returned: { type: 'integer', example: 3 },
    hasMore: {
      type: 'boolean',
      description: 'A further page may exist; advance with skip + returned',
    },
    truncated: {
      type: 'boolean',
      description:
        'True when the @odata.nextLink safety cap was reached and this result is incomplete',
    },
    bcPages: { type: 'integer', description: 'Number of Business Central pages read' },
  },
};

const pagingParams = [
  {
    name: 'top',
    in: 'query',
    description: 'Maximum records to return (default 50, max 100)',
    schema: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
  },
  {
    name: 'skip',
    in: 'query',
    description: 'Records to skip; advance by `meta.page.returned` for the next page',
    schema: { type: 'integer', minimum: 0, default: 0 },
  },
];

const schemas = {
  Programme: {
    type: 'object',
    required: ['code', 'name', 'qualificationLevel', 'noOfStages', 'blocked', 'upfrontPaymentPct'],
    properties: {
      code: { type: 'string', example: '101' },
      name: { type: 'string', example: 'Bachelor of Science in Computer Science' },
      qualificationLevel: {
        type: 'string',
        nullable: true,
        enum: ['Certificate', 'Diploma', 'Degree', 'Masters', 'Doctorate'],
        description: 'Enum "CHU Qualification Level" (AL 50105)',
      },
      noOfStages: { type: 'integer', minimum: 1, example: 4 },
      blocked: {
        type: 'boolean',
        description: 'Blocked programmes cannot be selected for new applications or registrations',
      },
      upfrontPaymentPct: {
        type: 'integer',
        minimum: 0,
        maximum: 100,
        description:
          'Payment threshold for unit registration; 0 inherits the University Setup default',
      },
    },
  },

  AcademicYear: {
    type: 'object',
    required: ['code'],
    properties: {
      code: { type: 'string', example: '2026' },
      description: { type: 'string', nullable: true, example: 'Academic Year 2026' },
      startDate: { type: 'string', format: 'date', nullable: true, example: '2026-01-05' },
      endDate: { type: 'string', format: 'date', nullable: true, example: '2026-12-18' },
    },
  },

  Semester: {
    type: 'object',
    required: ['code'],
    properties: {
      code: { type: 'string', example: '2026S1' },
      description: { type: 'string', nullable: true },
      academicYearCode: { type: 'string', nullable: true, example: '2026' },
      startDate: { type: 'string', format: 'date', nullable: true },
      endDate: { type: 'string', format: 'date', nullable: true },
    },
  },

  Unit: {
    type: 'object',
    required: ['code', 'name', 'creditHours', 'blocked'],
    properties: {
      code: { type: 'string', example: 'COM101' },
      name: { type: 'string', example: 'Introduction to Computing' },
      creditHours: {
        type: 'number',
        minimum: 0,
        example: 3,
        description: 'Decimal in AL (table 50139), so fractional credit hours are possible',
      },
      blocked: { type: 'boolean' },
    },
  },

  Application: {
    type: 'object',
    required: ['applicationNo'],
    properties: {
      applicationNo: { type: 'string', example: 'APP-0001' },
      firstName: { type: 'string' },
      middleName: { type: 'string' },
      lastName: { type: 'string' },
      dateOfBirth: { type: 'string', format: 'date', nullable: true },
      gender: {
        type: 'string',
        nullable: true,
        enum: ['Male', 'Female', 'Other', 'Not Specified'],
        description: 'Enum "CHU Gender" (AL 50106)',
      },
      nationalIdNo: { type: 'string', nullable: true },
      passportNo: { type: 'string', nullable: true },
      email: { type: 'string', nullable: true },
      phoneNo: { type: 'string', nullable: true },
      programmeCode: { type: 'string', nullable: true },
      academicYearCode: { type: 'string', nullable: true },
      applicationDate: { type: 'string', format: 'date', nullable: true },
      applicationFeeStatus: {
        type: 'string',
        nullable: true,
        enum: ['Not Paid', 'Paid', 'Waived'],
        description: 'Enum "CHU Application Fee Status" (AL 50107)',
      },
      status: {
        type: 'string',
        nullable: true,
        enum: ['Draft', 'Submitted', 'HOD Approved', 'Rejected', 'Approved'],
        description: 'Enum "CHU Application Status" (AL 50101)',
      },
      hodApprovedBy: { type: 'string', nullable: true },
      hodApprovalDate: { type: 'string', format: 'date', nullable: true },
      hodComments: { type: 'string', nullable: true, description: 'HOD note on the decision' },
      deanApprovedBy: { type: 'string', nullable: true },
      deanApprovalDate: { type: 'string', format: 'date', nullable: true },
      deanComments: { type: 'string', nullable: true, description: 'Dean note on the decision' },
      rejectedBy: { type: 'string', nullable: true },
      rejectionDate: { type: 'string', format: 'date', nullable: true },
      rejectionReason: { type: 'string', nullable: true },
    },
  },

  Student: {
    type: 'object',
    required: ['no', 'blocked'],
    properties: {
      no: { type: 'string', example: 'ADM0001', description: 'Admission number; also the Customer No.' },
      firstName: { type: 'string' },
      middleName: { type: 'string' },
      lastName: { type: 'string' },
      dateOfBirth: { type: 'string', format: 'date', nullable: true },
      gender: {
        type: 'string',
        nullable: true,
        enum: ['Male', 'Female', 'Other', 'Not Specified'],
      },
      nationalIdNo: { type: 'string', nullable: true },
      email: { type: 'string', nullable: true },
      phoneNo: { type: 'string', nullable: true },
      programmeCode: { type: 'string', nullable: true },
      academicYearCode: { type: 'string', nullable: true },
      customerNo: { type: 'string', nullable: true },
      applicationNo: { type: 'string', nullable: true },
      admissionDate: { type: 'string', format: 'date', nullable: true },
      blocked: { type: 'boolean' },
    },
  },

  Charge: {
    type: 'object',
    required: ['chargeCode', 'amount', 'stage', 'mandatory'],
    properties: {
      chargeCode: { type: 'string', example: 'TUITION01' },
      description: { type: 'string', nullable: true },
      accountType: {
        type: 'string',
        nullable: true,
        enum: ['G/L Account', 'Item'],
        description: 'Enum "CHU Charge Account Type" (AL 50104)',
      },
      accountNo: { type: 'string', nullable: true },
      amount: { type: 'number', example: 45000 },
      programmeCode: { type: 'string', nullable: true, description: 'Blank = any programme' },
      stage: { type: 'integer', example: 0, description: '0 = any stage' },
      semesterCode: { type: 'string', nullable: true, description: 'Blank = any semester' },
      mandatory: { type: 'boolean' },
      vatProdPostingGroup: { type: 'string', nullable: true },
    },
  },

  InvoiceLink: {
    type: 'object',
    required: ['studentNo', 'chargeCode', 'semesterCode', 'invoiceNo', 'amount', 'credited'],
    properties: {
      studentNo: { type: 'string', example: 'ADM0001' },
      chargeCode: { type: 'string', example: 'TUITION01' },
      semesterCode: { type: 'string', example: '2026S1' },
      invoiceNo: { type: 'string', example: 'SINV-1001' },
      amount: { type: 'number' },
      invoiceDate: { type: 'string', format: 'date', nullable: true },
      credited: { type: 'boolean' },
      creditMemoNo: { type: 'string', nullable: true },
    },
  },

  ApplicationCreateRequest: {
    type: 'object',
    required: ['firstName', 'lastName', 'programmeCode', 'academicYearCode'],
    description:
      'Creates a Draft application. `status` and `applicationFeeStatus` are deliberately not accepted: a client must not be able to declare its own approval or fee payment.',
    properties: {
      firstName: { type: 'string', maxLength: 50, example: 'Achieng' },
      middleName: { type: 'string', maxLength: 50 },
      lastName: { type: 'string', maxLength: 50, example: 'Otieno' },
      dateOfBirth: { type: 'string', format: 'date', example: '2004-03-11' },
      gender: { type: 'string', enum: ['Male', 'Female', 'Other', 'Not Specified'] },
      nationalIdNo: { type: 'string', maxLength: 20 },
      passportNo: { type: 'string', maxLength: 20 },
      email: { type: 'string', format: 'email', maxLength: 80 },
      phoneNo: { type: 'string', maxLength: 30 },
      parentGuardianName: { type: 'string', maxLength: 100 },
      parentGuardianPhone: { type: 'string', maxLength: 30 },
      programmeCode: { type: 'string', maxLength: 10, example: '101' },
      academicYearCode: { type: 'string', maxLength: 10, example: '2026' },
    },
  },

  DecisionRequest: {
    type: 'object',
    required: ['decision'],
    properties: {
      decision: { type: 'string', enum: ['approve', 'reject'] },
      comments: {
        type: 'string',
        maxLength: 250,
        description: 'Required when rejecting; optional when approving',
      },
    },
  },

  CreateRegistrationRequest: {
    type: 'object',
    required: ['studentNo', 'semesterCode'],
    properties: {
      studentNo: { type: 'string', example: 'ADM0001' },
      semesterCode: { type: 'string', example: '2026S1' },
    },
  },

  RegisterUnitRequest: {
    type: 'object',
    required: ['unitCode', 'stage'],
    properties: {
      unitCode: { type: 'string', example: 'COM101' },
      stage: { type: 'integer', minimum: 1, maximum: 20, example: 1 },
    },
  },

  GenerateInvoiceRequest: {
    type: 'object',
    required: ['studentNo', 'semesterCode'],
    properties: {
      studentNo: { type: 'string', example: 'ADM0001' },
      semesterCode: { type: 'string', example: '2026S1' },
    },
  },

  CreateCreditMemoRequest: {
    type: 'object',
    required: ['studentNo', 'semesterCode', 'chargeCode'],
    properties: {
      studentNo: { type: 'string', example: 'ADM0001' },
      semesterCode: { type: 'string', example: '2026S1' },
      chargeCode: { type: 'string', example: 'TUITION01' },
    },
  },

  PageMeta: pageMeta,
  ErrorResponse: errorEnvelope,
};

const errorResponses = {
  401: {
    description: 'Missing, invalid or expired bearer token',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
  },
  403: {
    description: 'The token role is not allowed to perform this operation',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
  },
  409: {
    description: 'The record is in a state that does not allow this operation',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
  },
  400: {
    description: 'Invalid or unexpected parameters',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
  },
  404: {
    description: 'No record with that key',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
  },
  502: {
    description: 'Business Central rejected the request or authentication failed',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
  },
  503: {
    description: 'Business Central is unconfigured, unavailable or rate limiting',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
  },
  504: {
    description: 'Business Central timed out',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
  },
};

/** Build the GET collection operation for one entity. */
function listOperation({ tag, summary, alSource, params = [], schemaRef, message }) {
  return {
    tags: [tag],
    summary,
    description: `${alSource} Results are ordered in Business Central so paging is stable; \`@odata.nextLink\` pages are followed server-side up to a safety cap, and \`meta.page.truncated\` discloses a capped result.`,
    parameters: [...params, ...pagingParams],
    responses: {
      200: {
        description: 'Records retrieved',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                success: { type: 'boolean', enum: [true] },
                data: { type: 'array', items: { $ref: `#/components/schemas/${schemaRef}` } },
                message: { type: 'string', example: message },
                meta: {
                  type: 'object',
                  properties: { page: { $ref: '#/components/schemas/PageMeta' } },
                },
              },
            },
          },
        },
      },
      400: errorResponses[400],
      502: errorResponses[502],
      503: errorResponses[503],
      504: errorResponses[504],
    },
  };
}

/** Build the GET single-record operation for one entity. */
function getOperation({ tag, summary, alSource, param, schemaRef, message }) {
  return {
    tags: [tag],
    summary,
    description: alSource,
    parameters: [param],
    responses: {
      200: {
        description: 'Record retrieved',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                success: { type: 'boolean', enum: [true] },
                data: { $ref: `#/components/schemas/${schemaRef}` },
                message: { type: 'string', example: message },
              },
            },
          },
        },
      },
      400: errorResponses[400],
      404: errorResponses[404],
      502: errorResponses[502],
      503: errorResponses[503],
    },
  };
}

const filterParam = (name, description, schema) => ({ name, in: 'query', description, schema });

/**
 * Build a write operation. Every write documents the AL operation it invokes and
 * the roles that may call it — a reviewer should never have to guess either.
 */
function actionOperation({
  tag,
  summary,
  alSource,
  roles,
  requestSchemaRef,
  dataSchema,
  message,
  status = 200,
}) {
  return {
    tags: [tag],
    summary,
    description: `${alSource}\n\nAllowed roles: ${roles.join(', ')}.`,
    ...(requestSchemaRef
      ? {
          requestBody: {
            required: true,
            content: {
              'application/json': { schema: { $ref: `#/components/schemas/${requestSchemaRef}` } },
            },
          },
        }
      : {}),
    responses: {
      [status]: {
        description: message,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                success: { type: 'boolean', enum: [true] },
                data: dataSchema ?? { type: 'object' },
                message: { type: 'string' },
                meta: {
                  type: 'object',
                  description:
                    'Present when a post-action read-back failed: the operation succeeded in AL, the reload did not.',
                  properties: {
                    warnings: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: { code: { type: 'string' }, message: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      403: errorResponses[403],
      404: errorResponses[404],
      409: errorResponses[409],
      502: errorResponses[502],
      503: errorResponses[503],
      504: errorResponses[504],
    },
  };
}

const pathParam = (name, example) => ({
  name,
  in: 'path',
  required: true,
  schema: { type: 'string', maxLength: 20, example },
});

export function buildOpenApiSpec({ config }) {
  const ACADEMIC_TAG = 'Academic — Programmes';
  const YEARS_TAG = 'Academic — Years, Semesters, Units';
  const ADMISSIONS_TAG = 'Admissions';
  const STUDENTS_TAG = 'Students';
  const FINANCE_TAG = 'Finance';

  return {
    openapi: '3.0.3',
    info: {
      title: 'Chuka University Student Admission & Registration API',
      version: '1.0.0',
      description: [
        'Node.js/Express API layer over the ChukaUniversity Business Central 260 AL extension.',
        '',
        'Read endpoints delegate to the AL API pages (publisher `chukauniversity`, group `admissions`,',
        'version `v1.0`); write endpoints delegate to the `[ServiceEnabled]` operations in codeunit 50193.',
        'Business Central remains the system of record and re-enforces every business rule.',
        '',
        'Responses always use one of two envelopes:',
        '`{ "success": true, "data": ..., "message": ... }` or',
        '`{ "success": false, "error": { "code": ..., "message": ..., "requestId": ... } }`.',
        '',
        'Authentication: every /api/v1 endpoint except /auth/login requires a bearer JWT from',
        'POST /api/v1/auth/login, and each route enforces the roles listed on it. The role claim in the',
        'token is the only authority for authorization; roles in request bodies are ignored.',
        'Applications and students carry personal data, so keep the service on a trusted network or',
        'behind TLS.',
      ].join('\n'),
    },
    servers: [{ url: `http://localhost:${config.port}`, description: 'Local development' }],
    // Applies to every operation unless it opts out with `security: []`
    // (only /health and /auth/login are anonymous).
    security: [{ bearerAuth: [] }],
    tags: [
      { name: 'System', description: 'Liveness and documentation' },
      { name: ACADEMIC_TAG, description: 'Programme master data (AL table 50130, API page 50183)' },
      { name: YEARS_TAG, description: 'Academic years, semesters and units (AL API pages 50184–50186)' },
      { name: ADMISSIONS_TAG, description: 'Application records (AL table 50150, API page 50187 — read-only)' },
      { name: STUDENTS_TAG, description: 'Admitted students (AL table 50165, API page 50188 — read-only)' },
      { name: FINANCE_TAG, description: 'Charges and billing references (AL API pages 50191, 50192)' },
    ],
    paths: {
      '/health': {
        get: {
          tags: ['System'],
          security: [],
          summary: 'Liveness and configuration readiness',
          description:
            'Never calls Business Central: a health check that depends on an upstream turns a BC outage into a restart loop. `bcConfigured` reports whether credentials are loaded.',
          responses: {
            200: {
              description: 'Service is running',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      success: { type: 'boolean', enum: [true] },
                      data: {
                        type: 'object',
                        properties: {
                          status: { type: 'string', example: 'ok' },
                          environment: { type: 'string', example: 'development' },
                          uptimeSeconds: { type: 'integer', example: 42 },
                          bcConfigured: { type: 'boolean', example: true },
                        },
                      },
                      message: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        },
      },

      '/api/v1/auth/login': {
        post: {
          tags: ['System'],
          security: [],
          summary: 'Sign in',
          description:
            'Exchanges staff credentials for a short-lived bearer token. Every failure returns the same 401 message, so account existence is not disclosed.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['email', 'password'],
                  properties: {
                    email: { type: 'string', format: 'email', example: 'registrar@chuka.ac.ke' },
                    password: { type: 'string', format: 'password', example: '...' },
                  },
                },
              },
            },
          },
          responses: {
            200: {
              description: 'Signed in',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      success: { type: 'boolean', enum: [true] },
                      data: {
                        type: 'object',
                        properties: {
                          accessToken: { type: 'string' },
                          tokenType: { type: 'string', example: 'Bearer' },
                          expiresIn: { type: 'integer', example: 3600 },
                          user: {
                            type: 'object',
                            properties: {
                              id: { type: 'string' },
                              email: { type: 'string' },
                              name: { type: 'string' },
                              role: { type: 'string' },
                            },
                          },
                        },
                      },
                      message: { type: 'string' },
                    },
                  },
                },
              },
            },
            400: errorResponses[400],
            401: errorResponses[401],
          },
        },
      },

      '/api/v1/auth/me': {
        get: {
          tags: ['System'],
          summary: 'Current identity',
          description: 'Returns the identity encoded in the presented token.',
          responses: {
            200: { description: 'Identity retrieved' },
            401: errorResponses[401],
          },
        },
      },

      '/api/v1/registrations': {
        post: actionOperation({
          tag: 'Registration',
          summary: 'Create a semester registration',
          alSource:
            'Delegates to AL `CreateSemesterRegistration` (codeunit 50193 → 50145). The registration starts Open; units are added next and committing re-checks the payment threshold.',
          roles: ['REGISTRAR', 'ADMIN'],
          requestSchemaRef: 'CreateRegistrationRequest',
          dataSchema: {
            type: 'object',
            properties: {
              registrationNo: { type: 'string', example: 'REG0001' },
              registration: { type: 'object' },
            },
          },
          message: 'Semester registration created',
          status: 201,
        }),
      },

      '/api/v1/registrations/{registrationNo}/units': {
        post: actionOperation({
          tag: 'Registration',
          summary: 'Register one unit on a registration',
          alSource:
            'Delegates to AL `RegisterUnit`, which re-checks eligibility and the payment threshold on every call. The response returns all unit lines so the UI redraws from stored state.',
          roles: ['REGISTRAR', 'ADMIN'],
          requestSchemaRef: 'RegisterUnitRequest',
          dataSchema: {
            type: 'object',
            properties: { registrationNo: { type: 'string' }, units: { type: 'array', items: { type: 'object' } } },
          },
          message: 'Unit registered',
        }),
        get: {
          tags: ['Registration'],
          summary: 'List the units on a registration',
          description: 'Delegates to AL API page 50190 (`unitRegistrations`), read-only.',
          parameters: [pathParam('registrationNo', 'REG0001')],
          responses: {
            200: { description: 'Registered units retrieved' },
            401: errorResponses[401],
            403: errorResponses[403],
            404: errorResponses[404],
          },
        },
      },

      '/api/v1/registrations/{registrationNo}/commit': {
        post: actionOperation({
          tag: 'Registration',
          summary: 'Commit a registration',
          alSource:
            'Delegates to AL `CommitRegistration`, which re-checks the payment threshold at commit time and moves the header to Registered.',
          roles: ['REGISTRAR', 'ADMIN'],
          dataSchema: {
            type: 'object',
            properties: { registrationNo: { type: 'string' }, registration: { type: 'object' } },
          },
          message: 'Registration committed',
        }),
      },

      '/api/v1/registrations/student/{no}': {
        get: {
          tags: ['Registration'],
          summary: 'List a student\'s registrations',
          description: 'Delegates to AL API page 50189 (`semesterRegistrations`), read-only.',
          parameters: [pathParam('no', 'ADM0001')],
          responses: { 200: { description: 'Registrations retrieved' }, 401: errorResponses[401], 403: errorResponses[403] },
        },
      },

      '/api/v1/finance/invoices': {
        post: actionOperation({
          tag: FINANCE_TAG,
          summary: 'Generate a student invoice',
          alSource:
            'Delegates to AL `GenerateStudentInvoice`: one standard sales invoice for all eligible unbilled charges, plus the link rows. The document is NOT posted — posting stays in the Business Central client.',
          roles: ['FINANCE', 'ADMIN'],
          requestSchemaRef: 'GenerateInvoiceRequest',
          dataSchema: {
            type: 'object',
            properties: { invoiceNo: { type: 'string', example: 'SINV-1001' }, invoiceLinks: { type: 'array', items: { type: 'object' } } },
          },
          message: 'Invoice generated',
          status: 201,
        }),
      },

      '/api/v1/finance/credit-memos': {
        post: actionOperation({
          tag: FINANCE_TAG,
          summary: 'Create a credit memo for a billed charge',
          alSource:
            'Delegates to AL `CreateCreditMemo`, which only accepts charges on a POSTED invoice and marks the link row credited.',
          roles: ['FINANCE', 'ADMIN'],
          requestSchemaRef: 'CreateCreditMemoRequest',
          dataSchema: { type: 'object', properties: { creditMemoNo: { type: 'string', example: 'SCM-1001' } } },
          message: 'Credit memo created',
          status: 201,
        }),
      },

      '/api/v1/programmes': {
        get: listOperation({
          tag: ACADEMIC_TAG,
          summary: 'List programmes',
          alSource: 'Delegates to AL API page 50183 (`programmes`, key `Code`).',
          params: [
            filterParam('blocked', 'Filter by blocked flag (`true`/`false`/`1`/`0`)', { type: 'boolean' }),
            filterParam('qualificationLevel', 'Exact match on qualification level', {
              type: 'string',
              enum: ['Certificate', 'Diploma', 'Degree', 'Masters', 'Doctorate'],
            }),
            filterParam('search', 'Substring match on the programme name', { type: 'string', maxLength: 100 }),
          ],
          schemaRef: 'Programme',
          message: 'Programmes retrieved successfully',
        }),
      },
      '/api/v1/programmes/{code}': {
        get: getOperation({
          tag: ACADEMIC_TAG,
          summary: 'Get one programme',
          alSource: 'Delegates to AL API page 50183, key `Code`.',
          param: pathParam('code', '101'),
          schemaRef: 'Programme',
          message: 'Programme retrieved successfully',
        }),
      },

      '/api/v1/academic-years': {
        get: listOperation({
          tag: YEARS_TAG,
          summary: 'List academic years',
          alSource: 'Delegates to AL API page 50184 (`academicYears`, key `Code`).',
          schemaRef: 'AcademicYear',
          message: 'Academic years retrieved successfully',
        }),
      },
      '/api/v1/academic-years/{code}': {
        get: getOperation({
          tag: YEARS_TAG,
          summary: 'Get one academic year',
          alSource: 'Delegates to AL API page 50184, key `Code`.',
          param: pathParam('code', '2026'),
          schemaRef: 'AcademicYear',
          message: 'Academic year retrieved successfully',
        }),
      },

      '/api/v1/semesters': {
        get: listOperation({
          tag: YEARS_TAG,
          summary: 'List semesters',
          alSource: 'Delegates to AL API page 50185 (`semesters`, key `Code`).',
          params: [
            filterParam('academicYearCode', 'Only semesters of this academic year', {
              type: 'string',
              maxLength: 20,
            }),
          ],
          schemaRef: 'Semester',
          message: 'Semesters retrieved successfully',
        }),
      },
      '/api/v1/semesters/{code}': {
        get: getOperation({
          tag: YEARS_TAG,
          summary: 'Get one semester',
          alSource: 'Delegates to AL API page 50185, key `Code`.',
          param: pathParam('code', '2026S1'),
          schemaRef: 'Semester',
          message: 'Semester retrieved successfully',
        }),
      },

      '/api/v1/units': {
        get: listOperation({
          tag: YEARS_TAG,
          summary: 'List units',
          alSource:
            'Delegates to AL API page 50186 (`units`, key `Code`). Note: the programme→unit allocation (table 50142) has no API page, so "units offered by programme X at stage N" cannot be answered yet.',
          params: [
            filterParam('blocked', 'Filter by blocked flag', { type: 'boolean' }),
            filterParam('search', 'Substring match on the unit name', { type: 'string', maxLength: 100 }),
          ],
          schemaRef: 'Unit',
          message: 'Units retrieved successfully',
        }),
      },
      '/api/v1/units/{code}': {
        get: getOperation({
          tag: YEARS_TAG,
          summary: 'Get one unit',
          alSource: 'Delegates to AL API page 50186, key `Code`.',
          param: pathParam('code', 'COM101'),
          schemaRef: 'Unit',
          message: 'Unit retrieved successfully',
        }),
      },

      '/api/v1/applications': {
        get: listOperation({
          tag: ADMISSIONS_TAG,
          summary: 'List student applications',
          alSource:
            'Delegates to AL API page 50187 (`studentApplications`, key `Application No.`). The page is read-only: submission and approvals are AL operations, not PATCHes.',
          params: [
            filterParam('status', 'Application status', {
              type: 'string',
              enum: ['Draft', 'Submitted', 'HOD Approved', 'Rejected', 'Approved'],
            }),
            filterParam('programmeCode', 'Programme code', { type: 'string', maxLength: 20 }),
            filterParam('academicYearCode', 'Academic year code', { type: 'string', maxLength: 20 }),
            filterParam('search', 'Substring match on the surname', { type: 'string', maxLength: 100 }),
          ],
          schemaRef: 'Application',
          message: 'Applications retrieved successfully',
        }),
        post: actionOperation({
          tag: ADMISSIONS_TAG,
          summary: 'Create an application (Draft)',
          alSource:
            'Delegates to AL `CreateApplication` (codeunit 50193 → 50194 intake). AL generates the application number and leaves the record in Draft with the fee unpaid; submission rules stay in codeunit 50153.',
          roles: ['ADMISSIONS_OFFICER', 'ADMIN'],
          requestSchemaRef: 'ApplicationCreateRequest',
          dataSchema: {
            type: 'object',
            properties: {
              applicationNo: { type: 'string', example: 'APP-0009' },
              application: { type: 'object' },
            },
          },
          message: 'Application created',
          status: 201,
        }),
      },
      '/api/v1/applications/{applicationNo}': {
        get: getOperation({
          tag: ADMISSIONS_TAG,
          summary: 'Get one application',
          alSource:
            'Delegates to AL API page 50187, key `Application No.`. Approval comments are not exposed by the AL page.',
          param: pathParam('applicationNo', 'APP-0001'),
          schemaRef: 'Application',
          message: 'Application retrieved successfully',
        }),
      },

      '/api/v1/applications/{applicationNo}/submit': {
        post: actionOperation({
          tag: ADMISSIONS_TAG,
          summary: 'Submit an application',
          alSource:
            'Delegates to AL `SubmitApplication`, which requires Draft status, a paid or waived fee, a government identifier and no duplicate for the year.',
          roles: ['ADMISSIONS_OFFICER', 'ADMIN'],
          dataSchema: {
            type: 'object',
            properties: { applicationNo: { type: 'string' }, application: { type: 'object' } },
          },
          message: 'Application submitted',
        }),
      },

      '/api/v1/applications/{applicationNo}/hod-decision': {
        post: actionOperation({
          tag: ADMISSIONS_TAG,
          summary: 'Record the HOD decision',
          alSource:
            'Delegates to AL `ApproveAsHOD` / `RejectAsHOD`. Only a HOD may call it; the stage is fixed by the route so a caller cannot act as another approver. AL requires status Submitted.',
          roles: ['HOD', 'ADMIN'],
          requestSchemaRef: 'DecisionRequest',
          dataSchema: {
            type: 'object',
            properties: { applicationNo: { type: 'string' }, application: { type: 'object' } },
          },
          message: 'HOD decision recorded',
        }),
      },

      '/api/v1/applications/{applicationNo}/dean-decision': {
        post: actionOperation({
          tag: ADMISSIONS_TAG,
          summary: 'Record the Dean decision',
          alSource:
            'Delegates to AL `ApproveAsDean` / `RejectAsDean`. AL requires status HOD Approved; a Dean approval creates the student and the standard Customer in the same transaction, and returns the admission number.',
          roles: ['DEAN', 'ADMIN'],
          requestSchemaRef: 'DecisionRequest',
          dataSchema: {
            type: 'object',
            properties: {
              applicationNo: { type: 'string' },
              studentNo: { type: 'string', nullable: true },
              application: { type: 'object' },
            },
          },
          message: 'Dean decision recorded',
        }),
      },

      '/api/v1/applications/{applicationNo}/student': {
        get: {
          tags: [ADMISSIONS_TAG],
          summary: 'Admission number for an application',
          description:
            'Delegates to AL `StudentNoForApplication`. A GET for the caller, but the AL operation is an action, so 404 means no student has been admitted yet.',
          parameters: [pathParam('applicationNo', 'APP-0001')],
          responses: {
            200: {
              description: 'Admission number retrieved',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      success: { type: 'boolean', enum: [true] },
                      data: {
                        type: 'object',
                        properties: { applicationNo: { type: 'string' }, studentNo: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
            401: errorResponses[401],
            403: errorResponses[403],
            404: errorResponses[404],
          },
        },
      },

      '/api/v1/students': {
        get: listOperation({
          tag: STUDENTS_TAG,
          summary: 'List admitted students',
          alSource:
            'Delegates to AL API page 50188 (`students`, key `No.`). A student row exists only after Dean approval created it together with the standard Customer.',
          params: [
            filterParam('programmeCode', 'Programme code', { type: 'string', maxLength: 20 }),
            filterParam('academicYearCode', 'Academic year code', { type: 'string', maxLength: 20 }),
            filterParam('blocked', 'Filter by blocked flag', { type: 'boolean' }),
            filterParam('search', 'Substring match on the surname', { type: 'string', maxLength: 100 }),
          ],
          schemaRef: 'Student',
          message: 'Students retrieved successfully',
        }),
      },
      '/api/v1/students/{no}': {
        get: getOperation({
          tag: STUDENTS_TAG,
          summary: 'Get one student',
          alSource:
            'Delegates to AL API page 50188, key `No.` (admission number, which is also the Customer No.).',
          param: pathParam('no', 'ADM0001'),
          schemaRef: 'Student',
          message: 'Student retrieved successfully',
        }),
      },

      '/api/v1/charges': {
        get: listOperation({
          tag: FINANCE_TAG,
          summary: 'List student charges',
          alSource: 'Delegates to AL API page 50191 (`studentCharges`, key `Charge Code`).',
          params: [
            filterParam('programmeCode', 'Programme code', { type: 'string', maxLength: 20 }),
            filterParam('semesterCode', 'Semester code', { type: 'string', maxLength: 20 }),
            filterParam('stage', 'Stage (0 = any stage)', { type: 'integer', minimum: 0, maximum: 20 }),
            filterParam('mandatory', 'Filter by mandatory flag', { type: 'boolean' }),
          ],
          schemaRef: 'Charge',
          message: 'Charges retrieved successfully',
        }),
      },
      '/api/v1/charges/{chargeCode}': {
        get: getOperation({
          tag: FINANCE_TAG,
          summary: 'Get one charge',
          alSource: 'Delegates to AL API page 50191, key `Charge Code`.',
          param: pathParam('chargeCode', 'TUITION01'),
          schemaRef: 'Charge',
          message: 'Charge retrieved successfully',
        }),
      },

      '/api/v1/invoice-links': {
        get: listOperation({
          tag: FINANCE_TAG,
          summary: 'List invoice links',
          alSource:
            'Delegates to AL API page 50192 (`invoiceLinks`, composite key: student, charge, semester, invoice) — hence list-only. These rows are the billing audit trail AL writes when it generates an invoice; they are not balances.',
          params: [
            filterParam('studentNo', 'Student number', { type: 'string', maxLength: 20 }),
            filterParam('semesterCode', 'Semester code', { type: 'string', maxLength: 20 }),
            filterParam('invoiceNo', 'Invoice number', { type: 'string', maxLength: 20 }),
            filterParam('chargeCode', 'Charge code', { type: 'string', maxLength: 20 }),
            filterParam('credited', 'Filter by credited flag', { type: 'boolean' }),
          ],
          schemaRef: 'InvoiceLink',
          message: 'Invoice links retrieved successfully',
        }),
      },
    },
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description:
            'Access token from POST /api/v1/auth/login. The role claim in the token is the only authority for authorization; roles in request bodies are ignored.',
        },
      },
      schemas,
    },
  };
}

/** Serves the UI at /docs and the raw document at /docs/openapi.json. */
export function createDocsRouter({ config }) {
  const router = Router();
  const spec = buildOpenApiSpec({ config });

  router.get('/openapi.json', (req, res) => res.json(spec));
  router.use('/', swaggerUi.serve, swaggerUi.setup(spec, { customSiteTitle: 'Chuka University API' }));

  return router;
}
