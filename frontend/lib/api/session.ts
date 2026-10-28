'use client'

/**
 * Access-token storage for the API client.
 *
 * Kept separate from `lib/auth.ts` on purpose. That module holds the *UI*
 * session (a name, an email and a role used to pick a dashboard); this one holds
 * the bearer token the Express API actually verifies. Until Phase 4 wires real
 * sign-in, this store is simply empty and every authenticated request returns
 * `401 UNAUTHENTICATED` — which is the honest state, not a simulated session.
 *
 * Storage mirrors the "Remember me" behaviour of `lib/auth.ts`: sessionStorage by
 * default, localStorage when the user asked to be remembered. Both are readable
 * by any script on the page, which is the accepted design here; the token is
 * short-lived (60 minutes by default) and carries no Business Central credential.
 */

const TOKEN_KEY = 'erp.token'

export type StoredToken = {
  accessToken: string
  /** Epoch milliseconds. Computed from the API's `expiresIn`, not parsed from the JWT. */
  expiresAt: number
}

function stores(): Storage[] {
  if (typeof window === 'undefined') return []
  return [sessionStorage, localStorage]
}

export function setAccessToken(accessToken: string, expiresInSeconds: number, persist = false): void {
  if (typeof window === 'undefined') return

  const token: StoredToken = {
    accessToken,
    expiresAt: Date.now() + expiresInSeconds * 1000,
  }
  const value = JSON.stringify(token)

  sessionStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(TOKEN_KEY)
  ;(persist ? localStorage : sessionStorage).setItem(TOKEN_KEY, value)
}

/**
 * The current token, or null when absent or expired.
 *
 * An expired entry is removed rather than returned: sending a token the server
 * will reject turns a clean "not signed in" state into a confusing 401 mid-workflow.
 */
export function getAccessToken(): string | null {
  for (const store of stores()) {
    try {
      const raw = store.getItem(TOKEN_KEY)
      if (!raw) continue

      const token = JSON.parse(raw) as StoredToken
      if (!token?.accessToken) continue

      if (typeof token.expiresAt === 'number' && token.expiresAt <= Date.now()) {
        store.removeItem(TOKEN_KEY)
        continue
      }

      return token.accessToken
    } catch {
      // Corrupted entry — treat as signed out rather than crashing the page.
      store.removeItem(TOKEN_KEY)
    }
  }

  return null
}

export function clearAccessToken(): void {
  for (const store of stores()) store.removeItem(TOKEN_KEY)
}
