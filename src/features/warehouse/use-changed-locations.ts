import * as React from "react"

import type { Pallet } from "@/lib/types"

const EMPTY = new Set<string>()

/**
 * Returns the set of locations whose occupant changed since the previous
 * snapshot, so the map can briefly flash cells updated by any session.
 */
export function useChangedLocations(
  byLocation: Map<string, Pallet>,
  ready: boolean
) {
  const [source, setSource] = React.useState<Map<string, Pallet> | null>(null)
  const [changed, setChanged] = React.useState<Set<string>>(EMPTY)

  // Derive the diff while rendering when a new snapshot arrives.
  if (ready && byLocation !== source) {
    setSource(byLocation)
    if (source) {
      const diff = new Set<string>()
      for (const [k, p] of byLocation)
        if (source.get(k)?.id !== p.id) diff.add(k)
      for (const k of source.keys()) if (!byLocation.has(k)) diff.add(k)
      if (diff.size > 0) setChanged(diff)
    }
  }

  React.useEffect(() => {
    if (changed.size === 0) return
    const t = window.setTimeout(() => setChanged(EMPTY), 1700)
    return () => window.clearTimeout(t)
  }, [changed])

  return changed
}
