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
 * Coverage: /health, academic master-data CRUD and the documented admissions,
 * student, registration, charge and billing operations.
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
            'VALIDATION_ERROR | NOT_FOUND | CONFLICT | UNAUTHENTICATED | FORBIDDEN | PASSWORD_CHANGE_REQUIRED | RATE_LIMITED | EMAIL_NOT_CONFIGURED | EMAIL_DELIVERY_FAILED | BC_AUTH_FAILED | BC_AUTH_HANDSHAKE_FAILED | BC_OPERATION_NOT_FOUND | BC_UNAVAILABLE | BC_RATE_LIMITED | BC_TIMEOUT | BC_NOT_CONFIGURED | BC_INVALID_RESPONSE | INTERNAL_ERROR',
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
    description: 'Maximum records to return (default 50, max 100)',
    schema: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
  },
  {
    name: 'skip',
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
      parentGuardianName: { type: 'string', nullable: true },
      parentGuardianPhone: { type: 'string', nullable: true },
      programmeCode: { type: 'string', nullable: true },
      academicYearCode: { type: 'string', nullable: true },
      applicationDate: { type: 'string', format: 'date', nullable: true },
      applicationFeeStatus: {
        type: 'string',
        nullable: true,
        enum: ['Not Paid', 'Paid', 'Waived'],
        description: 'Enum "CHU Application Fee Status" (AL 50107)',
      },
      paymentCode: { type: 'string', nullable: true, description: 'Receipt or transaction reference recorded by Finance/Admin' },
      paymentDate: { type: 'string', format: 'date', nullable: true },
      paymentAmount: { type: 'number', nullable: true },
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

  CashReceiptJournal: {
    type: 'object',
    required: ['id', 'amount'],
    properties: {
      id: { type: 'string', format: 'uuid' },
      journalTemplateName: { type: 'string', nullable: true },
      journalBatchName: { type: 'string', nullable: true },
      lineNo: { type: 'integer', nullable: true },
      postingDate: { type: 'string', format: 'date', nullable: true },
      documentType: { type: 'string', nullable: true },
      documentNo: { type: 'string', nullable: true },
      accountType: { type: 'string', nullable: true },
      accountNo: { type: 'string', nullable: true },
      description: { type: 'string', nullable: true },
      amount: { type: 'number' },
      amountLcy: { type: 'number', nullable: true },
      balAccountType: { type: 'string', nullable: true },
      balAccountNo: { type: 'string', nullable: true },
      applied: { type: 'boolean' },
      appliesToDocType: { type: 'string', nullable: true },
      appliesToDocNo: { type: 'string', nullable: true },
      correction: { type: 'boolean' },
      departmentCode: { type: 'string', nullable: true },
      programmeCode: { type: 'string', nullable: true },
      applicationNo: { type: 'string', nullable: true },
      paymentCode: { type: 'string', nullable: true },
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

  ProgrammeCreateRequest: {
    type: 'object',
    required: ['code'],
    description:
      'Inserts through AL API page 50183, one of the five entity sets AL allows writes on. Omitted fields keep the Business Central defaults — that is not the same as sending 0 or false.',
    properties: {
      code: { type: 'string', maxLength: 10, example: '101' },
      name: { type: 'string', maxLength: 100, example: 'BSc. Computer Science' },
      qualificationLevel: {
        type: 'string',
        enum: ['Certificate', 'Diploma', 'Degree', 'Masters', 'Doctorate'],
      },
      noOfStages: { type: 'integer', minimum: 1, maximum: 20 },
      blocked: { type: 'boolean' },
      upfrontPaymentPct: { type: 'integer', minimum: 0, maximum: 100 },
    },
  },

  UnitCreateRequest: {
    type: 'object',
    required: ['code'],
    description:
      'Inserts through AL API page 50186. `creditHours` is an AL Decimal, so fractional credit is accepted and never rounded.',
    properties: {
      code: { type: 'string', maxLength: 10, example: 'CSC101' },
      name: { type: 'string', maxLength: 100, example: 'Introduction to Programming' },
      creditHours: { type: 'number', minimum: 0, maximum: 100, example: 3 },
      blocked: { type: 'boolean' },
    },
  },

  SemesterCreateRequest: {
    type: 'object',
    required: ['code'],
    description:
      'Inserts through AL API page 50185. A semester must exist before a student can be registered into it; `academicYearCode` must be a year that already exists.',
    properties: {
      code: { type: 'string', maxLength: 10, example: '2026S1' },
      description: { type: 'string', maxLength: 100, example: 'September 2026 semester' },
      academicYearCode: { type: 'string', maxLength: 10, example: '2026' },
      startDate: { type: 'string', format: 'date', example: '2026-09-01' },
      endDate: { type: 'string', format: 'date', example: '2026-12-20' },
    },
  },

  AcademicYearCreateRequest: {
    type: 'object',
    required: ['code'],
    description:
      'Inserts through AL API page 50184. Dates are Edm.Date in the page, so they travel as ISO days; an end before the start is rejected.',
    properties: {
      code: { type: 'string', maxLength: 10, example: '2026' },
      description: { type: 'string', maxLength: 100, example: 'Academic year 2026/27' },
      startDate: { type: 'string', format: 'date', example: '2026-09-01' },
      endDate: { type: 'string', format: 'date', example: '2027-06-30' },
    },
  },

  ProgrammeUpdateRequest: {
    type: 'object',
    minProperties: 1,
    description: 'Editable programme fields; the code in the URL is immutable.',
    properties: {
      name: { type: 'string', maxLength: 100 },
      qualificationLevel: {
        type: 'string',
        nullable: true,
        enum: ['Certificate', 'Diploma', 'Degree', 'Masters', 'Doctorate'],
      },
      noOfStages: { type: 'integer', minimum: 1, maximum: 20 },
      blocked: { type: 'boolean' },
      upfrontPaymentPct: { type: 'integer', minimum: 0, maximum: 100 },
    },
  },

  AcademicYearUpdateRequest: {
    type: 'object',
    minProperties: 1,
    description: 'Editable academic-year fields; the code in the URL is immutable.',
    properties: {
      description: { type: 'string', nullable: true, maxLength: 100 },
      startDate: { type: 'string', format: 'date', nullable: true },
      endDate: { type: 'string', format: 'date', nullable: true },
    },
  },

  SemesterUpdateRequest: {
    type: 'object',
    minProperties: 1,
    description: 'Editable semester fields; the code in the URL is immutable.',
    properties: {
      description: { type: 'string', nullable: true, maxLength: 100 },
      academicYearCode: { type: 'string', nullable: true, maxLength: 10 },
      startDate: { type: 'string', format: 'date', nullable: true },
      endDate: { type: 'string', format: 'date', nullable: true },
    },
  },

  UnitUpdateRequest: {
    type: 'object',
    minProperties: 1,
    description: 'Editable unit fields; the code in the URL is immutable.',
    properties: {
      name: { type: 'string', maxLength: 100 },
      creditHours: { type: 'number', minimum: 0, maximum: 100 },
      blocked: { type: 'boolean' },
    },
  },

  DecisionRequest: {
    type: 'object',
    required: ['applicationNo', 'decision'],
    properties: {
      applicationNo: { type: 'string', example: 'APP-0001' },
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
    required: ['registrationNo', 'unitCode', 'stage'],
    properties: {
      registrationNo: { type: 'string', example: 'REG0001' },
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

  ApplicationKeyRequest: {
    type: 'object',
    required: ['applicationNo'],
    properties: { applicationNo: { type: 'string', example: 'APP-0001' } },
  },

  ApplicationPaymentRequest: {
    type: 'object',
    required: ['applicationNo', 'paymentCode', 'paymentDate', 'paymentAmount'],
    properties: {
      applicationNo: { type: 'string', example: 'APP-0001' },
      paymentCode: { type: 'string', maxLength: 50, example: 'MPESA-ABC123' },
      paymentDate: { type: 'string', format: 'date', example: '2026-10-29' },
      paymentAmount: { type: 'number', exclusiveMinimum: 0, example: 2500 },
    },
  },

  RegistrationKeyRequest: {
    type: 'object',
    required: ['registrationNo'],
    properties: { registrationNo: { type: 'string', example: 'REG0001' } },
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
    description: 'Invalid, missing or unexpected request body fields',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
  },
  404: {
    description: 'No record with that key',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
  },
  429: {
    description: 'Too many attempts; the caller is rate limited',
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

/**
 * Build the POST body form of a read from the same descriptors that describe its
 * query parameters: the two spellings carry identical fields, and
 * `addGetReadAliases` derives the GET entry from what this produces.
 */
function bodyRequest(descriptors, { required } = {}) {
  const properties = {};

  for (const { name, description, schema } of descriptors) {
    properties[name] = description ? { ...schema, description } : schema;
  }

  return {
    required: true,
    content: {
      'application/json': {
        schema: {
          type: 'object',
          additionalProperties: false,
          properties,
          ...(required ? { required } : {}),
        },
      },
    },
  };
}

/** Shared response block for a collection read, used by both verbs. */
function listResponses(schemaRef, message) {
  return {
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
  };
}

/** Shared response block for a single-record read, used by both verbs. */
function getResponses(schemaRef, message) {
  return {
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
  };
}

const LIST_DESCRIPTION_SUFFIX =
  'Results are ordered in Business Central so paging is stable; `@odata.nextLink` pages are followed server-side up to a safety cap, and `meta.page.truncated` discloses a capped result.';

/** Build the POST collection operation for one entity (alias of the GET read). */
function listOperation({ tag, summary, alSource, params = [], schemaRef, message }) {
  return {
    tags: [tag],
    summary,
    description: `${alSource} ${LIST_DESCRIPTION_SUFFIX}`,
    requestBody: bodyRequest([...params, ...pagingParams]),
    responses: listResponses(schemaRef, message),
  };
}

/**
 * Build the GET collection operation — the portal's read contract.
 *
 * Same filters, bounds and defaults as the POST alias; the only difference is
 * where the input travels (`in: query`, typed, instead of a JSON body).
 */
function getListOperation({ tag, summary, alSource, params = [], schemaRef, message }) {
  return {
    tags: [tag],
    summary,
    description: `${alSource} Unknown parameters are rejected with 400 rather than ignored, so a typo cannot silently widen the result. ${LIST_DESCRIPTION_SUFFIX}`,
    parameters: [...params, ...pagingParams].map(queryParameterOf),
    responses: listResponses(schemaRef, message),
  };
}

/** Build the POST single-record operation for one entity. */
/** Build the POST single-record operation (alias of the GET read). */
function getOperation({ tag, summary, alSource, param, schemaRef, message }) {
  return {
    tags: [tag],
    summary,
    description: alSource,
    requestBody: bodyRequest([param], { required: [param.name] }),
    responses: getResponses(schemaRef, message),
  };
}

/**
 * Build the GET single-record operation: the key is a path segment
 * (`GET /programmes/101`), which is what a client can cache and link to.
 */
function getOneOperation({ tag, summary, alSource, param, schemaRef, message }) {
  return {
    tags: [tag],
    summary,
    description: alSource,
    parameters: [pathParameterOf(param)],
    responses: getResponses(schemaRef, message),
  };
}

const filterParam = (name, description, schema) => ({ name, description, schema });

/** A validation descriptor becomes an OpenAPI query parameter. */
function queryParameterOf({ name, description, schema }) {
  return { name, in: 'query', required: false, schema, ...(description ? { description } : {}) };
}

/** A validation descriptor becomes an OpenAPI path parameter. */
function pathParameterOf({ name, description, schema }) {
  return { name, in: 'path', required: true, schema, ...(description ? { description } : {}) };
}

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

function academicCrudOperation({
  tag,
  summary,
  alSource,
  roles,
  requestSchemaRef,
  dataSchema,
  message,
}) {
  return {
    tags: [tag],
    summary,
    description: `${alSource}\n\nAllowed roles: ${roles.join(', ')}.`,
    parameters: [{
      name: 'code',
      in: 'path',
      required: true,
      description: 'Immutable Business Central record key',
      schema: { type: 'string', maxLength: 20 },
    }],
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
      200: {
        description: message,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                success: { type: 'boolean', enum: [true] },
                ...(dataSchema ? { data: dataSchema } : {}),
                message: { type: 'string' },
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

/** A body property that identifies the record, replacing the old path parameter. */
const pathParam = (name, example) => ({
  name,
  description: `Key of the record (${name})`,
  schema: { type: 'string', maxLength: 20, example },
});

/**
 * Derive the GET read contract from the documented POST aliases.
 *
 * Each read is described once — as the POST body form — and its GET twin is
 * generated from it. Writing the GET entry by hand would mean maintaining two
 * descriptions of one contract, and a filter added to one of them would silently
 * disappear from the other.
 *
 * The derivation is mechanical (`…/list` → `GET <base>`, `…/get` → `GET <base>/{key}`)
 * which is safe because `docs.test.js` compares the document against the routers
 * in both directions: a GET the routers serve but this function fails to predict
 * fails that test, and so does a GET this function invents.
 */
function addGetReadAliases(paths) {
  for (const [path, pathItem] of Object.entries(paths)) {
    const post = pathItem.post;
    if (!post?.requestBody) continue;

    const base = path.replace(/\/(list|get)$/, '');
    if (base === path) continue;

    const bodySchema = post.requestBody.content['application/json'].schema;
    const properties = bodySchema.properties ?? {};

    if (path.endsWith('/list')) {
      // Every body property becomes a query parameter, paging included.
      paths[base] = {
        ...(paths[base] ?? {}),
        get: {
          tags: post.tags,
          summary: `${post.summary} (GET)`,
          description: `${post.description} This GET form carries the same filters and paging as query parameters.`,
          parameters: Object.keys(properties).map((name) =>
            queryParameterOf({ name, schema: properties[name] }),
          ),
          responses: post.responses,
        },
      };
      continue;
    }

    // A single-record read: the one required body property is the path key.
    const key = (bodySchema.required ?? [])[0];
    if (!key) continue;

    paths[`${base}/{${key}}`] = {
      ...(paths[`${base}/{${key}}`] ?? {}),
      get: {
        tags: post.tags,
        summary: `${post.summary} (GET)`,
        description: `${post.description} This GET form carries the key as a path segment.`,
        parameters: [
          pathParameterOf({
            name: key,
            description: `Key of the record (${key})`,
            schema: properties[key],
          }),
        ],
        responses: post.responses,
      },
    };
  }
}

export function buildOpenApiSpec({ config }) {
  const ACADEMIC_TAG = 'Academic — Programmes';
  const YEARS_TAG = 'Academic — Years, Semesters, Units';
  const ADMISSIONS_TAG = 'Admissions';
  const STUDENTS_TAG = 'Students';
  const FINANCE_TAG = 'Finance';

  const spec = {
    openapi: '3.0.3',
    info: {
      title: 'Chuka University Student Admission & Registration API',
      version: '1.0.0',
      description: [
        'Node.js/Express API layer over the ChukaUniversity Business Central 260 AL extension.',
        '',
        'Reads are `GET` with query parameters (`GET /api/v1/programmes?top=2`) or a path key',
        '(`GET /api/v1/programmes/101`). The `POST …/list` and `POST …/get` forms are kept as',
        'non-breaking aliases that accept the same fields as a JSON body; writes take a JSON body.',
        'Unknown query parameters are rejected with 400 rather than silently ignored.',
        '',
        // 'Read endpoints delegate to the AL API pages (publisher `chukauniversity`, group `admissions`,',
        // 'version `v1.0`); write endpoints delegate to the `[ServiceEnabled]` operations in codeunit 50122.',
        // 'Business Central remains the system of record and re-enforces every business rule.',
        // '',
        // 'Every operation takes its input as a JSON request body — there are no path or query parameters,',
        // 'including for reads (`POST …/list` and `POST …/get`). Unauthenticated operations are /health,',
        // '/api/v1/auth/login and the documentation itself.',
        // '',
        // 'Responses always use one of two envelopes:',
        // '`{ "success": true, "data": ..., "message": ... }` or',
        // '`{ "success": false, "error": { "code": ..., "message": ..., "requestId": ... } }`.',
        // '',
        // 'Authentication: every /api/v1 endpoint except /auth/login requires a bearer JWT from',
        // 'POST /api/v1/auth/login, and each route enforces the roles listed on it. The role claim in the',
        // 'token is the only authority for authorization; roles in request bodies are ignored.',
        // 'Applications and students carry personal data, so keep the service on a trusted network or',
        // 'behind TLS.',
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
          summary: 'Sign in',          description:
            'Exchanges portal credentials for a short-lived bearer token. The account is read from Business Central (`CHU Portal User`, table 50176) and the scrypt password verification happens in this API; if Business Central is unconfigured or unreachable the answer is 503, never a fallback success. Every credential failure returns the same 401 message, so account existence is not disclosed. The token carries a revocation counter (`ver`): logging out, changing the role, disabling the account or changing the password invalidates every token already issued for it.', 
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

      '/api/v1/auth/logout': {
        post: {
          tags: ['System'],
          summary: 'Sign out',
          description:
            'Invalidates every token already issued to the calling account, not just the one presented — signing out on one browser also ends that account\'s other sessions. The token to present is the one being revoked. Tokens issued before this endpoint existed (no `ver` claim) have a 60-minute lifetime and are not tracked.',
          responses: {
            200: {
              description: 'Signed out; the presented token and every other token for the account are invalid',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      success: { type: 'boolean', enum: [true] },
                      data: {
                        type: 'object',
                        properties: { signedOut: { type: 'boolean', enum: [true] } },
                      },
                      message: { type: 'string' },
                    },
                  },
                },
              },
            },
            401: errorResponses[401],
          },
        },
      },

      '/api/v1/registrations': {
        post: actionOperation({
          tag: 'Registration',
          summary: 'Create a semester registration',
          alSource:
            'Delegates to AL `CreateSemesterRegistration` (codeunit 50122 → 50121). The registration starts Open; units are added next and committing re-checks the payment threshold.',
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

      '/api/v1/registrations/units': {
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
      },

      '/api/v1/registrations/units/list': {
        post: {
          tags: ['Registration'],
          summary: 'List the units on a registration',
          description: 'Delegates to AL API page 50190 (`unitRegistrations`), read-only.',
          requestBody: bodyRequest([pathParam('registrationNo', 'REG0001')], {
            required: ['registrationNo'],
          }),
          responses: {
            200: { description: 'Registered units retrieved' },
            401: errorResponses[401],
            403: errorResponses[403],
            404: errorResponses[404],
          },
        },
      },

      '/api/v1/registrations/commit': {
        post: actionOperation({
          tag: 'Registration',
          summary: 'Commit a registration',
          alSource:
            'Delegates to AL `CommitRegistration`, which re-checks the payment threshold at commit time and moves the header to Registered.',
          roles: ['REGISTRAR', 'ADMIN'],
          requestSchemaRef: 'RegistrationKeyRequest',
          dataSchema: {
            type: 'object',
            properties: { registrationNo: { type: 'string' }, registration: { type: 'object' } },
          },
          message: 'Registration committed',
        }),
      },

      '/api/v1/registrations/list': {
        post: {
          tags: ['Registration'],
          summary: 'List a student\'s registrations',
          description: 'Delegates to AL API page 50189 (`semesterRegistrations`), read-only.',
          requestBody: bodyRequest([pathParam('studentNo', 'ADM0001')], {
            required: ['studentNo'],
          }),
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
        post: actionOperation({
          tag: ACADEMIC_TAG,
          summary: 'Create a programme',
          alSource:
            'Inserts through AL API page 50183 (`programmes`, key `Code`), one of the five entity sets AL allows writes on. The response is the record Business Central stored, including the defaults AL applied. A duplicate code answers 409.',
          roles: ['REGISTRAR', 'ADMIN'],
          requestSchemaRef: 'ProgrammeCreateRequest',
          dataSchema: { $ref: '#/components/schemas/Programme' },
          message: 'Programme created',
          status: 201,
        }),
      },
      '/api/v1/programmes/{code}': {
        patch: academicCrudOperation({
          tag: ACADEMIC_TAG,
          summary: 'Update a programme',
          alSource: 'Updates editable fields on AL API page 50183 and returns the updated Business Central record.',
          roles: ['REGISTRAR', 'ADMIN'],
          requestSchemaRef: 'ProgrammeUpdateRequest',
          dataSchema: { $ref: '#/components/schemas/Programme' },
          message: 'Programme updated',
        }),
        delete: academicCrudOperation({
          tag: ACADEMIC_TAG,
          summary: 'Delete a programme',
          alSource: 'Deletes the programme from AL API page 50183; Business Central rejects deletion when the programme is still referenced.',
          roles: ['REGISTRAR', 'ADMIN'],
          message: 'Programme deleted',
        }),
      },

      '/api/v1/programmes/list': {
        post: listOperation({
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
      '/api/v1/programmes/get': {
        post: getOperation({
          tag: ACADEMIC_TAG,
          summary: 'Get one programme',
          alSource: 'Delegates to AL API page 50183, key `Code`.',
          param: pathParam('code', '101'),
          schemaRef: 'Programme',
          message: 'Programme retrieved successfully',
        }),
      },

      '/api/v1/academic-years': {
        post: actionOperation({
          tag: YEARS_TAG,
          summary: 'Create an academic year',
          alSource:
            'Inserts through AL API page 50184 (`academicYears`, key `Code`). Dates are Edm.Date, so an ISO day is the only accepted form; an end date before the start is a 400.',
          roles: ['REGISTRAR', 'ADMIN'],
          requestSchemaRef: 'AcademicYearCreateRequest',
          dataSchema: { $ref: '#/components/schemas/AcademicYear' },
          message: 'Academic year created',
          status: 201,
        }),
      },
      '/api/v1/academic-years/{code}': {
        patch: academicCrudOperation({
          tag: YEARS_TAG,
          summary: 'Update an academic year',
          alSource: 'Updates editable fields on AL API page 50184 and returns the updated Business Central record.',
          roles: ['REGISTRAR', 'ADMIN'],
          requestSchemaRef: 'AcademicYearUpdateRequest',
          dataSchema: { $ref: '#/components/schemas/AcademicYear' },
          message: 'Academic year updated',
        }),
        delete: academicCrudOperation({
          tag: YEARS_TAG,
          summary: 'Delete an academic year',
          alSource: 'Deletes the academic year from AL API page 50184; Business Central rejects deletion when it is still referenced.',
          roles: ['REGISTRAR', 'ADMIN'],
          message: 'Academic year deleted',
        }),
      },

      '/api/v1/academic-years/list': {
        post: listOperation({
          tag: YEARS_TAG,
          summary: 'List academic years',
          alSource: 'Delegates to AL API page 50184 (`academicYears`, key `Code`).',
          schemaRef: 'AcademicYear',
          message: 'Academic years retrieved successfully',
        }),
      },
      '/api/v1/academic-years/get': {
        post: getOperation({
          tag: YEARS_TAG,
          summary: 'Get one academic year',
          alSource: 'Delegates to AL API page 50184, key `Code`.',
          param: pathParam('code', '2026'),
          schemaRef: 'AcademicYear',
          message: 'Academic year retrieved successfully',
        }),
      },

      '/api/v1/semesters': {
        post: actionOperation({
          tag: YEARS_TAG,
          summary: 'Create a semester',
          alSource:
            'Inserts through AL API page 50185 (`semesters`, key `Code`). AL refuses a semester whose academic year does not exist; dates are Edm.Date, so ISO days are the only accepted form.',
          roles: ['REGISTRAR', 'ADMIN'],
          requestSchemaRef: 'SemesterCreateRequest',
          dataSchema: { $ref: '#/components/schemas/Semester' },
          message: 'Semester created',
          status: 201,
        }),
      },
      '/api/v1/semesters/{code}': {
        patch: academicCrudOperation({
          tag: YEARS_TAG,
          summary: 'Update a semester',
          alSource: 'Updates editable fields on AL API page 50185 and returns the updated Business Central record.',
          roles: ['REGISTRAR', 'ADMIN'],
          requestSchemaRef: 'SemesterUpdateRequest',
          dataSchema: { $ref: '#/components/schemas/Semester' },
          message: 'Semester updated',
        }),
        delete: academicCrudOperation({
          tag: YEARS_TAG,
          summary: 'Delete a semester',
          alSource: 'Deletes the semester from AL API page 50185; Business Central rejects deletion when it is still referenced.',
          roles: ['REGISTRAR', 'ADMIN'],
          message: 'Semester deleted',
        }),
      },

      '/api/v1/semesters/list': {
        post: listOperation({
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
      '/api/v1/semesters/get': {
        post: getOperation({
          tag: YEARS_TAG,
          summary: 'Get one semester',
          alSource: 'Delegates to AL API page 50185, key `Code`.',
          param: pathParam('code', '2026S1'),
          schemaRef: 'Semester',
          message: 'Semester retrieved successfully',
        }),
      },

      '/api/v1/units': {
        post: actionOperation({
          tag: YEARS_TAG,
          summary: 'Create a unit',
          alSource:
            'Inserts through AL API page 50186 (`units`, key `Code`). `creditHours` is an AL Decimal and is stored exactly as sent — it is never rounded here.',
          roles: ['REGISTRAR', 'ADMIN'],
          requestSchemaRef: 'UnitCreateRequest',
          dataSchema: { $ref: '#/components/schemas/Unit' },
          message: 'Unit created',
          status: 201,
        }),
      },
      '/api/v1/units/{code}': {
        patch: academicCrudOperation({
          tag: YEARS_TAG,
          summary: 'Update a unit',
          alSource: 'Updates editable fields on AL API page 50186 and returns the updated Business Central record.',
          roles: ['REGISTRAR', 'ADMIN'],
          requestSchemaRef: 'UnitUpdateRequest',
          dataSchema: { $ref: '#/components/schemas/Unit' },
          message: 'Unit updated',
        }),
        delete: academicCrudOperation({
          tag: YEARS_TAG,
          summary: 'Delete a unit',
          alSource: 'Deletes the unit from AL API page 50186; Business Central rejects deletion when it is still referenced.',
          roles: ['REGISTRAR', 'ADMIN'],
          message: 'Unit deleted',
        }),
      },

      '/api/v1/units/list': {
        post: listOperation({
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
      '/api/v1/units/get': {
        post: getOperation({
          tag: YEARS_TAG,
          summary: 'Get one unit',
          alSource: 'Delegates to AL API page 50186, key `Code`.',
          param: pathParam('code', 'COM101'),
          schemaRef: 'Unit',
          message: 'Unit retrieved successfully',
        }),
      },

      '/api/v1/applications/list': {
        post: listOperation({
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
      },

      '/api/v1/applications': {
        post: actionOperation({
          tag: ADMISSIONS_TAG,
          summary: 'Create an application (Draft)',
          alSource:
            'Delegates to AL `CreateApplication` (codeunit 50122 `CreateFromJson`). AL generates the application number and leaves the record in Draft with the fee unpaid; submission rules stay in codeunit 50122.',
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

      '/api/v1/applications/get': {
        post: getOperation({
          tag: ADMISSIONS_TAG,
          summary: 'Get one application',
          alSource:
            'Delegates to AL API page 50187, key `Application No.`. The page exposes the approval audit trail including `hodComments` and `deanComments`.',
          param: pathParam('applicationNo', 'APP-0001'),
          schemaRef: 'Application',
          message: 'Application retrieved successfully',
        }),
      },

      '/api/v1/applications/submit': {
        post: actionOperation({
          tag: ADMISSIONS_TAG,
          summary: 'Submit an application',
          alSource:
            'Delegates to AL `SubmitApplication`, which requires Draft status, a paid or waived fee, a government identifier and no duplicate for the year.',
          roles: ['ADMISSIONS_OFFICER', 'ADMIN'],
          requestSchemaRef: 'ApplicationKeyRequest',
          dataSchema: {
            type: 'object',
            properties: { applicationNo: { type: 'string' }, application: { type: 'object' } },
          },
          message: 'Application submitted',
        }),
      },

      '/api/v1/applications/payment': {
        post: actionOperation({
          tag: ADMISSIONS_TAG,
          summary: 'Confirm an application fee payment',
          alSource:
            'Delegates to AL `ConfirmApplicationPayment`. The operation stores the receipt code, date and amount, marks the fee Paid, and only accepts a Draft application.',
          roles: ['ADMIN'],
          requestSchemaRef: 'ApplicationPaymentRequest',
          dataSchema: {
            type: 'object',
            properties: { applicationNo: { type: 'string' }, application: { type: 'object' } },
          },
          message: 'Application payment confirmed',
        }),
      },

      '/api/v1/applications/hod-decision': {
        post: actionOperation({
          tag: ADMISSIONS_TAG,
          summary: 'Record the HOD decision',
          alSource:
            'Delegates to AL `ApproveAsHOD` / `RejectAsHOD`. Only a HOD may call it; the stage is fixed by the route so a caller cannot act as another approver. AL requires status Submitted.',
          roles: ['HOD'],
          requestSchemaRef: 'DecisionRequest',
          dataSchema: {
            type: 'object',
            properties: { applicationNo: { type: 'string' }, application: { type: 'object' } },
          },
          message: 'HOD decision recorded',
        }),
      },

      '/api/v1/applications/dean-decision': {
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

      '/api/v1/applications/issue-letter': {
        post: actionOperation({
          tag: ADMISSIONS_TAG,
          summary: 'Issue an admission letter',
          alSource: 'Delegates to AL `IssueAdmissionLetter`. The Registrar admits the student after Dean approval; the status becomes Admitted and the admission letter is generated.',
          roles: ['REGISTRAR'],
          requestSchemaRef: 'ApplicationKeyRequest',
          dataSchema: { type: 'object', properties: { applicationNo: { type: 'string' }, application: { type: 'object' } } },
          message: 'Admission letter issued',
        }),
      },

      '/api/v1/applications/sign-letter': {
        post: actionOperation({
          tag: ADMISSIONS_TAG,
          summary: 'Sign an admission letter',
          alSource: 'Delegates to AL `SignAdmissionLetter`. Only the Vice-Chancellor can sign an issued admission letter.',
          roles: ['VICE_CHANCELLOR'],
          requestSchemaRef: 'ApplicationKeyRequest',
          dataSchema: { type: 'object', properties: { applicationNo: { type: 'string' }, application: { type: 'object' } } },
          message: 'Admission letter signed',
        }),
      },

      '/api/v1/applications/student': {
        post: {
          tags: [ADMISSIONS_TAG],
          summary: 'Admission number for an application',
          description:
            'Delegates to AL `StudentNoForApplication`, so 404 means no student has been admitted yet.',
          requestBody: bodyRequest([pathParam('applicationNo', 'APP-0001')], {
            required: ['applicationNo'],
          }),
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

      '/api/v1/students/all': {
        get: {
          tags: [STUDENTS_TAG],
          summary: 'List every admitted student',
          description:
            'Returns every record from AL API page 50188 (`students`, key `No.`) in one response, walking page by page instead of exposing `top`/`skip`. Filters are the same as the paged list. `meta.page.count` is the number returned and `meta.page.truncated` is true when the safety cap (1,000 pages / 100,000 records) was reached, so a capped result is never presented as complete. Identity and contact details come from the standard Business Central Customer linked by `customerNo`; if that enrichment read fails, the records are returned with a `CUSTOMER_READ_FAILED` warning and `customer: null` rather than guessed values.',
          parameters: [
            queryParameterOf({
              name: 'programmeCode',
              description: 'Restrict to one programme',
              schema: { type: 'string', maxLength: 20, example: '101' },
            }),
            queryParameterOf({
              name: 'academicYearCode',
              description: 'Restrict to one academic year',
              schema: { type: 'string', maxLength: 20, example: '2026' },
            }),
            queryParameterOf({
              name: 'blocked',
              description: 'Filter by the blocked flag',
              schema: { type: 'boolean' },
            }),
            queryParameterOf({
              name: 'search',
              description: 'Substring match on the surname',
              schema: { type: 'string', maxLength: 100 },
            }),
          ],
          responses: {
            200: {
              description: 'All students retrieved',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      success: { type: 'boolean', enum: [true] },
                      data: { type: 'array', items: { $ref: '#/components/schemas/Student' } },
                      message: { type: 'string' },
                      meta: {
                        type: 'object',
                        properties: {
                          page: {
                            type: 'object',
                            properties: {
                              count: { type: 'integer', example: 1240 },
                              truncated: { type: 'boolean', example: false },
                            },
                          },
                          warnings: { type: 'array', items: { type: 'object' } },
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
            502: errorResponses[502],
            503: errorResponses[503],
            504: errorResponses[504],
          },
        },
      },

      '/api/v1/students/list': {
        post: listOperation({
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
      '/api/v1/students/get': {
        post: getOperation({
          tag: STUDENTS_TAG,
          summary: 'Get one student',
          alSource:
            'Delegates to AL API page 50188, key `No.` (admission number, which is also the Customer No.).',
          param: pathParam('no', 'ADM0001'),
          schemaRef: 'Student',
          message: 'Student retrieved successfully',
        }),
      },

      '/api/v1/dashboard/summary': {
        get: {
          tags: [ADMISSIONS_TAG],
          summary: 'Dashboard counts',
          description:
            'Counts derived from AL API pages 50187 (`studentApplications`) and 50188 (`students`). Nothing is estimated: every number is the length of records Business Central returned. `truncated` means the `@odata.nextLink` safety cap was reached and the number is a LOWER BOUND. There is no "below fee threshold" figure because `CalcQualifyingPaymentPercent` is not exposed by codeunit 50122.',
          parameters: [
            queryParameterOf({
              name: 'academicYearCode',
              schema: { type: 'string', maxLength: 20, example: '2026' },
              description: 'Restrict the counts to one academic year',
            }),
          ],
          responses: {
            200: {
              description: 'Counts retrieved',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      success: { type: 'boolean', enum: [true] },
                      data: {
                        type: 'object',
                        properties: {
                          academicYearCode: { type: 'string', nullable: true, example: '2026' },
                          applications: {
                            type: 'object',
                            properties: {
                              total: { type: 'integer', example: 128 },
                              truncated: { type: 'boolean', example: false },
                              byStatus: {
                                type: 'object',
                                properties: {
                                  draft: { type: 'integer' },
                                  submitted: { type: 'integer' },
                                  hodApproved: { type: 'integer' },
                                  approved: { type: 'integer' },
                                  rejected: { type: 'integer' },
                                },
                              },
                              unclassified: {
                                type: 'integer',
                                description: 'Non-zero means BC holds a status this contract does not know',
                              },
                              awaitingReview: { type: 'integer' },
                            },
                          },
                          students: {
                            type: 'object',
                            properties: {
                              total: { type: 'integer', example: 96 },
                              truncated: { type: 'boolean', example: false },
                            },
                          },
                        },
                      },
                      message: { type: 'string', example: 'Dashboard summary retrieved successfully' },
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
        },
      },

      '/api/v1/charges/list': {
        post: listOperation({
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
      '/api/v1/charges/get': {
        post: getOperation({
          tag: FINANCE_TAG,
          summary: 'Get one charge',
          alSource: 'Delegates to AL API page 50191, key `Charge Code`.',
          param: pathParam('chargeCode', 'TUITION01'),
          schemaRef: 'Charge',
          message: 'Charge retrieved successfully',
        }),
      },

      '/api/v1/invoice-links/list': {
        post: listOperation({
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
      '/api/v1/cash-receipt-journals': {
        get: getListOperation({
          tag: FINANCE_TAG,
          summary: 'List application fee cash receipts',
          alSource: 'Delegates to AL API page 50163 (`cashReceiptJournals`), which exposes the journal lines created when application fees are confirmed.',
          params: [
            filterParam('applicationNo', 'Application number', { type: 'string', maxLength: 20 }),
            filterParam('paymentCode', 'Payment/receipt code', { type: 'string', maxLength: 50 }),
          ],
          schemaRef: 'CashReceiptJournal',
          message: 'Cash receipt journal lines retrieved successfully',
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

  // --- Portal accounts, password management and student self-service ---------
  //
  // Written here, in one block, because these are the only operations whose data
  // lives in Business Central's custom `CHU Portal User` table (50176) rather than
  // in an AL API page of admission/academic data. The docs test still checks each
  // path against the routers, so none of this can drift into fiction.
  spec.tags.push({
    name: 'Users',
    description:
      'Portal accounts stored in Business Central (AL table 50176 `CHU Portal User`, API page 50179). Administrator-only. Password hashes are never part of this contract.',
  });

  Object.assign(spec.components.schemas, {
    PortalUser: {
      type: 'object',
      required: ['id', 'email', 'name', 'role', 'active'],
      properties: {
        id: { type: 'string', description: 'Portal account GUID (stable across an email change)' },
        email: { type: 'string', format: 'email', description: 'Login identifier; unique' },
        name: { type: 'string' },
        role: {
          type: 'string',
          enum: ['ADMIN', 'ADMISSIONS_OFFICER', 'HOD', 'DEAN', 'REGISTRAR', 'FINANCE', 'STUDENT', 'LECTURER', 'VICE_CHANCELLOR'],
          description: 'Mirrors AL enum 50113. LECTURER and VICE_CHANCELLOR have no data surface yet.',
        },
        department: { type: 'string' },
        faculty: { type: 'string' },
        phoneNo: { type: 'string' },
        active: { type: 'boolean', description: 'A disabled account cannot sign in and its tokens stop working' },
        customerNo: {
          type: 'string',
          nullable: true,
          description:
            'The standard Business Central Customer behind a student account. Creating an account never creates a customer.',
        },
        lastLoginAt: { type: 'string', nullable: true },
        passwordChangedAt: { type: 'string', nullable: true },
      },
    },
    PortalUserCreate: {
      type: 'object',
      required: ['email', 'name', 'role'],
      properties: {
        email: { type: 'string', format: 'email', maxLength: 80 },
        name: { type: 'string', minLength: 2, maxLength: 100 },
        role: { type: 'string', enum: ['ADMIN', 'ADMISSIONS_OFFICER', 'HOD', 'DEAN', 'REGISTRAR', 'FINANCE', 'STUDENT', 'LECTURER', 'VICE_CHANCELLOR'] },
        department: { type: 'string', maxLength: 100, description: 'Required for HOD' },
        faculty: { type: 'string', maxLength: 100, description: 'Required for DEAN' },
        phoneNo: { type: 'string', maxLength: 30 },
        customerNo: { type: 'string', maxLength: 20, description: 'Existing Customer No.; never created here' },
        active: { type: 'boolean', default: true },
      },
    },
    PortalUserUpdate: { type: 'object', description: 'Any subset of PortalUserCreate' },
  });

  const queryParam = (name, schema, description) => ({ name, in: 'query', required: false, schema, description });
  const emailPath = {
    name: 'email',
    in: 'path',
    required: true,
    schema: { type: 'string', format: 'email' },
    description: 'URL-encoded portal account email',
  };

  Object.assign(spec.paths, {
    '/api/v1/users': {
      get: {
        tags: ['Users'],
        summary: 'List portal accounts',
        description:
          'Reads AL API page 50179 (`portalUsers`, key `Email`). Administrator only. Returns no credential material — the stored scrypt hash is not on that page.',
        parameters: [
          queryParam('role', { type: 'string' }, 'Filter by portal role'),
          queryParam('active', { type: 'boolean' }, 'Filter by account status'),
          queryParam('search', { type: 'string', maxLength: 100 }, 'Substring match on name or email'),
          queryParam('top', { type: 'integer', minimum: 1, maximum: 100, default: 50 }, 'Page size'),
          queryParam('skip', { type: 'integer', minimum: 0, default: 0 }, 'Records to skip'),
        ],
        responses: {
          200: {
            description: 'Portal accounts, with paging metadata',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', enum: [true] },
                    data: { type: 'array', items: { $ref: '#/components/schemas/PortalUser' } },
                    meta: { type: 'object', properties: { page: pageMeta } },
                    message: { type: 'string' },
                  },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
          502: errorResponses[502],
          503: errorResponses[503],
          504: errorResponses[504],
        },
      },
      post: {
        tags: ['Users'],
        summary: 'Create a portal account',
        description:
          'Creates the account in Business Central through AL codeunit 50122 (`CreatePortalUser`) and sets its credential to a scrypt hash of the temporary initial password `12345678`. Nothing is emailed: the administrator passes the email address and temporary password to the user out of band. The password is never returned by this endpoint. Until the user replaces it, the API restricts their session to changing the password (`PASSWORD_CHANGE_REQUIRED`). A duplicate email or unknown role is refused by AL.',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/PortalUserCreate' } } },
        },
        responses: {
          201: {
            description: 'Created in Business Central',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', enum: [true] },
                    data: { $ref: '#/components/schemas/PortalUser' },
                    message: { type: 'string' },
                  },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
          502: errorResponses[502],
          503: errorResponses[503],
          504: errorResponses[504],
        },
      },
    },

    '/api/v1/users/{email}': {
      get: {
        tags: ['Users'],
        summary: 'Get one portal account',
        description: 'Reads one account from AL API page 50179 by its email key.',
        parameters: [emailPath],
        responses: {
          200: {
            description: 'The account',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', enum: [true] },
                    data: { $ref: '#/components/schemas/PortalUser' },
                    message: { type: 'string' },
                  },
                },
              },
            },
          },
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
          503: errorResponses[503],
        },
      },
      post: {
        tags: ['Users'],
        summary: 'Update a portal account',
        description:
          'Applies a partial update through AL codeunit 50122 (`UpdatePortalUser`). A role or status change raises the account token version, so existing sessions end immediately. Sending `email` changes the login identifier and also ends existing sessions.',
        parameters: [emailPath],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/PortalUserUpdate' } } },
        },
        responses: {
          200: {
            description: 'Updated in Business Central',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', enum: [true] },
                    data: { $ref: '#/components/schemas/PortalUser' },
                    message: { type: 'string' },
                  },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
          502: errorResponses[502],
          503: errorResponses[503],
          504: errorResponses[504],
        },
      },
    },

    '/api/v1/students/me': {
      get: {
        tags: [STUDENTS_TAG],
        summary: "Get the signed-in student's own record",
        description:
          'Student accounts only (an administrator may also call it). Resolves the account `customerNo` link and returns that one student: the standard Business Central Customer plus the academic admission record. An account with no customer link is a 404, never a guess.',
        responses: {
          200: {
            description: 'The caller\'s student record',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', enum: [true] },
                    data: { $ref: '#/components/schemas/Student' },
                    message: { type: 'string' },
                  },
                },
              },
            },
          },
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
          503: errorResponses[503],
        },
      },
    },

    '/api/v1/portal/me': {
      get: {
        tags: [STUDENTS_TAG],
        summary: "Get the signed-in student's portal overview",
        description:
          'Student accounts only. Returns the applications whose email matches the signed-in account, the admission record when one exists, the fee invoices and the semester registrations. Everything is scoped by the token\'s email: there is no identifier in the URL, so a student cannot read another applicant\'s file. Optional sections (fees, registrations) degrade to `meta.warnings` rather than failing the whole overview.',
        responses: {
          200: {
            description: 'Portal overview retrieved',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', enum: [true] },
                    data: {
                      type: 'object',
                      properties: {
                        account: {
                          type: 'object',
                          properties: {
                            email: { type: 'string', format: 'email' },
                            name: { type: 'string' },
                            customerNo: { type: 'string', nullable: true },
                          },
                        },
                        applications: { type: 'array', items: { type: 'object' } },
                        admission: { type: 'object', nullable: true },
                        fees: { type: 'object' },
                        registrations: { type: 'array', items: { type: 'object' } },
                      },
                    },
                    meta: {
                      type: 'object',
                      properties: {
                        warnings: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: {
                              code: { type: 'string' },
                              message: { type: 'string' },
                            },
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
          401: errorResponses[401],
          403: errorResponses[403],
          503: errorResponses[503],
        },
      },
    },

    '/api/v1/public/programmes': {
      get: {
        tags: [ADMISSIONS_TAG],
        security: [],
        summary: 'List open programmes for applicants',
        description:
          'Anonymous read of the open programme catalogue (AL API page 50183), used by the public registration form. Blocked programmes are excluded; no applicant or student data is reachable from this route.',
        responses: {
          200: { description: 'Open programmes' },
          502: errorResponses[502],
          503: errorResponses[503],
          504: errorResponses[504],
        },
      },
    },

    '/api/v1/public/academic-years': {
      get: {
        tags: [ADMISSIONS_TAG],
        security: [],
        summary: 'List academic years for applicants',
        description:
          'Anonymous read of the academic years (AL API page 50184) used by the public registration form.',
        responses: {
          200: { description: 'Academic years' },
          502: errorResponses[502],
          503: errorResponses[503],
          504: errorResponses[504],
        },
      },
    },

    '/api/v1/public/applications': {
      post: {
        tags: [ADMISSIONS_TAG],
        security: [],
        summary: 'Submit a public registration application',
        description:
          'Creates a Draft application and a pending Business Central Customer atomically. Creates a linked STUDENT portal account and sends a one-time password setup link by email. The applicant chooses their own password and can then sign in while the application is still being reviewed. The application stays Draft because AL only accepts submission when the fee is paid or waived. Rate limited per caller.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['firstName', 'lastName', 'email', 'programmeCode', 'academicYearCode'],
                properties: {
                  firstName: { type: 'string', maxLength: 50 },
                  middleName: { type: 'string', maxLength: 50 },
                  lastName: { type: 'string', maxLength: 50 },
                  dateOfBirth: { type: 'string', format: 'date' },
                  gender: { type: 'string', enum: ['Male', 'Female', 'Other', 'Not Specified'] },
                  nationalIdNo: { type: 'string', maxLength: 20 },
                  passportNo: { type: 'string', maxLength: 20 },
                  email: { type: 'string', format: 'email', maxLength: 80 },
                  phoneNo: { type: 'string', maxLength: 30 },
                  parentGuardianName: { type: 'string', maxLength: 100 },
                  parentGuardianPhone: { type: 'string', maxLength: 30 },
                  programmeCode: { type: 'string', maxLength: 10 },
                  academicYearCode: { type: 'string', maxLength: 10 },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Application received',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', enum: [true] },
                    data: {
                      type: 'object',
                      properties: {
                        applicationNo: { type: 'string' },
                        application: { type: 'object' },
                        account: {
                          type: 'object',
                          properties: {
                            created: { type: 'boolean' },
                            existing: { type: 'boolean' },
                            customerNo: { type: 'string' },
                            setupEmailSent: { type: 'boolean' },
                          },
                        },
                      },
                    },
                    message: { type: 'string' },
                    meta: { type: 'object' },
                  },
                },
              },
            },
          },
          400: errorResponses[400],
          409: errorResponses[409],
          429: errorResponses[429],
          502: errorResponses[502],
          503: errorResponses[503],
          504: errorResponses[504],
        },
      },
    },

    '/api/v1/auth/password/reset': {
      post: {
        tags: ['System'],
        security: [],
        summary: 'Request a password reset email',
        description:
          'Sends a short-lived reset or first-time password setup link. The response does not reveal whether the account exists. Requests are rate limited.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: {
                  email: { type: 'string', format: 'email' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Reset request accepted; no account existence information is disclosed' },
          400: errorResponses[400],
          429: errorResponses[429],
          502: errorResponses[502],
          503: errorResponses[503],
          504: errorResponses[504],
        },
      },
    },

    '/api/v1/auth/password/reset/complete': {
      post: {
        tags: ['System'],
        security: [],
        summary: 'Complete an email-verified password reset',
        description:
          'Verifies the signed, expiring reset token, stores a new scrypt password hash in Business Central and invalidates the reset link and all existing sessions.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['token', 'newPassword'],
                properties: {
                  token: { type: 'string' },
                  newPassword: { type: 'string', format: 'password', minLength: 12, maxLength: 200 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Password reset completed' },
          400: errorResponses[400],
          401: errorResponses[401],
          429: errorResponses[429],
          502: errorResponses[502],
          503: errorResponses[503],
          504: errorResponses[504],
        },
      },
    },

    '/api/v1/auth/password/change': {
      post: {
        tags: ['System'],
        summary: 'Change the signed-in password',
        description:
          'Requires the current password. Stores the new scrypt hash in Business Central, raises the account token version (ending every other session) and returns a freshly issued token so the caller is not signed out by their own change.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['currentPassword', 'newPassword'],
                properties: {
                  currentPassword: { type: 'string', format: 'password' },
                  newPassword: { type: 'string', format: 'password', minLength: 12, maxLength: 200 },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Password changed; a new token is returned',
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
          502: errorResponses[502],
          503: errorResponses[503],
          504: errorResponses[504],
        },
      },
    },
  });

  addGetReadAliases(spec.paths);

  return spec;
}

/** Serves the UI at /docs and the raw document at /docs/openapi.json. */
export function createDocsRouter({ config }) {
  const router = Router();
  const spec = buildOpenApiSpec({ config });

  router.get('/openapi.json', (req, res) => res.json(spec));
  router.use('/', swaggerUi.serve, swaggerUi.setup(spec, { customSiteTitle: 'Chuka University API' }));

  return router;
}
