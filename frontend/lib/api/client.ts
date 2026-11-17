'use client'

/**
 * The one place the browser talks to the Express API.
 *
 * Rules this file exists to enforce:
 *  - The base URL comes from `NEXT_PUBLIC_API_BASE_URL`; no production URL is
 *    hardcoded. In development it falls back to the API's documented default.
 *  - Reads are `GET` with query parameters, writes are `POST` with a JSON body —
 *    the contract the API actually serves (see apis/src/docs/openapi.js).
 *  - Authentication is a bearer token from `lib/api/session.ts`. Business Central
 *    credentials never come near the browser: the API holds them and the browser
 *    never calls BC.
 *  - One response envelope is unwrapped here, so a page branches on data/error
 *    instead of on `success` in eight different places.
 */

import { clearAccessToken, getAccessToken } from './session'

const CONFIGURED_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL?.trim()

/** Generous but finite: a Business Central round trip can be slow, never infinite. */
const DEFAULT_TIMEOUT_MS = 20_000

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: { field: string; message: string }[]
  readonly requestId?: string

  constructor({ code, message, status, details, requestId }: {
    code: string
    message: string
    status: number
    details?: { field: string; message: string }[]
    requestId?: string
  }) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.details = details
    this.requestId = requestId
  }
}

export type PageMeta = {
  top: number
  skip: number
  returned: number
  hasMore: boolean
  truncated: boolean
  bcPages: number
}

export type Warning = { code: string; message: string }

export type ApiResult<T> = {
  data: T
  message?: string
  meta?: { page?: PageMeta; warnings?: Warning[] }
}

/** Query values are URL-safe primitives; undefined/null/'' are dropped. */
export type Query = Record<string, string | number | boolean | undefined | null>

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  query?: Query
  body?: unknown
  timeoutMs?: number
}

/**
 * Resolved lazily so a misconfigured production deployment fails with a clear
 * message instead of silently calling a developer's localhost.
 */
export function apiBaseUrl(): string {
  if (CONFIGURED_BASE_URL) return CONFIGURED_BASE_URL.replace(/\/+$/, '')

  if (process.env.NODE_ENV !== 'production') return 'http://localhost:3001'

  throw new ApiError({
    code: 'API_NOT_CONFIGURED',
    message:
      'NEXT_PUBLIC_API_BASE_URL is not set. Configure it before building for production.',
    status: 0,
  })
}

function buildUrl(path: string, query?: Query): string {
  const url = new URL(`${apiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`)

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === '') continue
    url.searchParams.set(key, String(value))
  }

  return url.toString()
}

/**
 * Performs one API call and unwraps the envelope.
 *
 * Throws {@link ApiError} for every failure — HTTP error, API envelope error,
 * timeout, or an unreachable server — so a caller has exactly one thing to catch.
 * A timeout is reported as `TIMEOUT` rather than a generic network failure,
 * because a write that timed out may still have succeeded upstream and the UI
 * must not claim otherwise.
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
  const { method = 'GET', query, body, timeoutMs = DEFAULT_TIMEOUT_MS } = options
  const url = buildUrl(path, query)
  const token = getAccessToken()

  let response: Response
  try {
    response = await fetch(url, {
      method,
      // `no-store`: student and application data must never come from a browser
      // cache after the user has signed out or lost a role.
      cache: 'no-store',
      headers: {
        accept: 'application/json',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new ApiError({
        code: 'TIMEOUT',
        message: `The API did not respond within ${Math.round(timeoutMs / 1000)} seconds.`,
        status: 0,
      })
    }
    throw new ApiError({
      code: 'NETWORK_ERROR',
      message: `Cannot reach the API at ${apiBaseUrl()}. Is it running?`,
      status: 0,
    })
  }

  // A rejected token will never become valid again, so drop it the first time the
  // API says so. `erp:unauthorized` lets the UI layer clear its own state and
  // redirect once; every page would otherwise show a stale screen with a 401.
  if (response.status === 401 && token) {
    clearAccessToken()
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('erp:unauthorized'))
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new ApiError({
      code: 'INVALID_RESPONSE',
      message: 'The API returned a response that is not JSON.',
      status: response.status,
    })
  }

  const envelope = payload as
    | { success: true; data: unknown; message?: string; meta?: ApiResult<T>['meta'] }
    | { success: false; error?: { code?: string; message?: string; details?: { field: string; message: string }[]; requestId?: string } }

  if (envelope?.success === false) {
    const error = envelope.error ?? {}
    throw new ApiError({
      code: error.code ?? 'ERROR',
      message: error.message ?? 'The request failed.',
      status: response.status,
      details: error.details,
      requestId: error.requestId,
    })
  }

  if (!response.ok || envelope?.success !== true) {
    // A non-2xx body that is not our envelope (a proxy, a gateway, a crash page).
    throw new ApiError({
      code: 'HTTP_ERROR',
      message: `The API responded with status ${response.status}.`,
      status: response.status,
    })
  }

  return { data: envelope.data as T, message: envelope.message, meta: envelope.meta }
}

/**
 * A message for the user, derived from the API's error code.
 *
 * These are the API's documented codes (apis/src/shared/errors, README error
 * table). Anything unmapped falls back to the server's own message, which is
 * authored and client-safe for 4xx.
 */
export function apiErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return 'Something went wrong. Please try again.'
  }

  switch (error.code) {
    case 'API_NOT_CONFIGURED':
      return error.message
    case 'NETWORK_ERROR':
      return error.message
    case 'TIMEOUT':
      return error.message
    case 'UNAUTHENTICATED':
      // The API already authors distinct, safe messages for this code: a wrong
      // password on /auth/login ("Invalid email or password"), an expired token,
      // and an invalid reset link. Replacing them with one generic sentence made a
      // failed sign-in look like an expired session.
      return error.message
    case 'ACCOUNT_INACTIVE':
      return error.message
    case 'APPLICATION_EXISTS':
      // Authored by the API: it names the duplicate and points the applicant at
      // sign-in. The generic CONFLICT sentence below is about a stale ETag.
      return error.message
    case 'FORBIDDEN':
      return 'Your role does not allow this action.'
    case 'VALIDATION_ERROR':
      // The API names the offending field; showing it saves a round trip.
      return error.details?.length
        ? `${error.details.map((d) => `${d.field}: ${d.message}`).join(' · ')}`
        : error.message
    case 'BC_NOT_CONFIGURED':
      return 'The API is running, but Business Central is not configured yet. Set the BC_* variables in apis/.env and restart the API.'
    case 'BC_AUTH_FAILED':
    case 'BC_AUTH_HANDSHAKE_FAILED':
      return 'The API could not authenticate to Business Central. Check the service account credentials on the API server.'
    case 'BC_OPERATION_NOT_FOUND':
      return 'The AL operation is not published as a web service in Business Central yet.'
    case 'BC_UNAVAILABLE':
    case 'BC_UPSTREAM_ERROR':
      return withRequestId('Business Central is not responding. Try again shortly.', error)
    case 'BC_TIMEOUT':
      return 'Business Central did not answer in time. The request may still have been applied — reload before retrying.'
    case 'BC_INVALID_RESPONSE':
      return 'Business Central returned an unexpected response. The API log holds the details.'
    case 'BC_SETUP_INCOMPLETE':
      return 'Business Central is not configured for the portal yet. An administrator must complete University Setup (number series and posting groups) before this can work.'
    case 'PASSWORD_CHANGE_REQUIRED':
      return 'Change your temporary password before using the rest of the system.'
    case 'EMAIL_NOT_CONFIGURED':
      return 'Password recovery email is not configured. Contact the university administrator.'
    case 'EMAIL_DELIVERY_FAILED':
      return 'The password recovery email could not be sent. Try again later.'
    case 'NOT_FOUND':
      return 'That record does not exist in Business Central.'
    case 'CONFLICT':
      // The API authors its 4xx messages. A duplicate programme code or a stale
      // ETag therefore reaches the user as what actually happened, instead of
      // being replaced by one sentence that describes neither.
      return error.message
    case 'INTERNAL_ERROR':
      return withRequestId('The API hit an unexpected error. Use this request ID when checking the API log.', error)
    default:
      return withRequestId(error.message, error)
  }
}

function withRequestId(message: string, error: ApiError): string {
  return error.requestId ? `${message} Request ID: ${error.requestId}` : message
}
