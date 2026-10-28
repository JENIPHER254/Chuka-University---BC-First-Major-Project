'use client'

import { useCallback, useEffect, useState } from 'react'

/**
 * Minimal data-loading hook: one request, an explicit loading state, the error
 * object, and a `reload()` the UI can wire to a Retry button.
 *
 * Deliberately small. A caching layer (React Query or SWR) would be a new
 * dependency, and the brief requires a justification for those; reload-on-demand
 * is enough for screens that read a list and refresh after a write.
 *
 * `deps` behaves like a `useEffect` dependency list. `load` is intentionally not a
 * dependency — an inline arrow is a new function every render and would re-fetch
 * forever. Pass anything the request depends on through `deps`.
 */

export type AsyncState<T> =
  | { status: 'loading'; data?: T; error?: undefined }
  | { status: 'ready'; data: T; error?: undefined }
  | { status: 'error'; data?: T; error: unknown }

export function useApi<T>(load: () => Promise<T>, deps: readonly unknown[] = []) {
  const [state, setState] = useState<AsyncState<T>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  const reload = useCallback(() => setAttempt((value) => value + 1), [])

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })

    load()
      .then((data) => {
        if (!cancelled) setState({ status: 'ready', data })
      })
      .catch((error: unknown) => {
        // A component that unmounted mid-request must not update state.
        if (!cancelled) setState({ status: 'error', error })
      })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `load` is excluded on purpose (see above)
  }, [...deps, attempt])

  return { ...state, reload }
}
