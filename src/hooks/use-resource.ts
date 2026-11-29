import * as React from "react"

import { ApiError, onDataChange } from "@/lib/api"
import { notifyUnauthorized } from "@/features/auth/auth-events"

interface Options {
  /** Re-fetch interval while the tab is visible. */
  pollMs?: number
  /** Skip fetching entirely (e.g. missing permission). */
  enabled?: boolean
}

export interface Resource<T> {
  data: T | undefined
  error: Error | undefined
  loading: boolean
  refreshing: boolean
  refresh: () => Promise<void>
  lastUpdated: number | undefined
}

/**
 * Minimal fetch-and-poll hook. Polls while the page is visible, refetches
 * when the tab regains focus and whenever the data layer reports a change.
 */
export function useResource<T>(
  fetcher: () => Promise<T>,
  { pollMs, enabled = true }: Options = {}
): Resource<T> {
  const [data, setData] = React.useState<T>()
  const [error, setError] = React.useState<Error>()
  const [refreshing, setRefreshing] = React.useState(false)
  const [lastUpdated, setLastUpdated] = React.useState<number>()
  const fetcherRef = React.useRef(fetcher)
  const inflight = React.useRef(false)

  React.useEffect(() => {
    fetcherRef.current = fetcher
  })

  const refresh = React.useCallback(async () => {
    if (inflight.current) return
    inflight.current = true
    setRefreshing(true)
    try {
      const result = await fetcherRef.current()
      setData(result)
      setError(undefined)
      setLastUpdated(Date.now())
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) notifyUnauthorized()
      setError(err instanceof Error ? err : new Error(String(err)))
    } finally {
      inflight.current = false
      setRefreshing(false)
    }
  }, [])

  React.useEffect(() => {
    if (!enabled) return
    void refresh()
    const unsubscribe = onDataChange(() => void refresh())
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh()
    }
    document.addEventListener("visibilitychange", onVisible)
    const timer = pollMs
      ? window.setInterval(() => {
          if (document.visibilityState === "visible") void refresh()
        }, pollMs)
      : undefined
    return () => {
      unsubscribe()
      document.removeEventListener("visibilitychange", onVisible)
      if (timer) window.clearInterval(timer)
    }
  }, [enabled, pollMs, refresh])

  return {
    data,
    error,
    loading: data === undefined && error === undefined && enabled,
    refreshing,
    refresh,
    lastUpdated,
  }
}
