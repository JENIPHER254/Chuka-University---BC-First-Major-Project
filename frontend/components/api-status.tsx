'use client'

/**
 * Footer indicator for the connection to the Express API.
 *
 * This is real data: it calls the public `GET /health` endpoint, so it reports
 * whether the API is reachable and — separately — whether the API has Business
 * Central credentials loaded. Those are two different failures and saying so
 * avoids the usual "the app is broken" when the truth is "apis/.env is empty".
 *
 * Uses the existing Badge component and footer markup, so it adds no styling.
 */

import { Badge } from '@/components/shared'
import { ApiError, apiErrorMessage } from '@/lib/api/client'
import { api } from '@/lib/api/endpoints'
import { useApi } from '@/lib/api/hooks'

export function ApiStatus() {
  const { status, data, error } = useApi(() => api.health(), [])

  if (status === 'loading') {
    return <span title="Checking the Express API…"><Badge tone="neutral">API: checking…</Badge></span>
  }

  if (status === 'error') {
    return (
      <span title={apiErrorMessage(error)}>
        <Badge tone="red">API: unreachable</Badge>
      </span>
    )
  }

  if (!data.bcConfigured) {
    return (
      <span title="The API answered, but its Business Central settings are incomplete. Records will not load until apis/.env is configured.">
        <Badge tone="amber">API: connected · BC not configured</Badge>
      </span>
    )
  }

  return (
    <span title={`API ${data.environment}, up ${data.uptimeSeconds}s, Business Central configured`}>
      <Badge tone="green">API: connected</Badge>
    </span>
  )
}

/** True when the API is known to be unconfigured for Business Central. */
export function isBcNotConfigured(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'BC_NOT_CONFIGURED'
}
