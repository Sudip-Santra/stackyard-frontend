import * as React from "react"

import { useResource, type Resource } from "@/hooks/use-resource"
import { api } from "@/lib/api"
import type { Pallet, WarehouseSnapshot } from "@/lib/types"
import { STORAGE_CAPACITY } from "@/lib/warehouse"

/**
 * Floor refresh interval. The brief requires changes from other sessions to
 * appear within 5 s; polling every 3 s keeps the worst case (interval + request
 * time) comfortably under that.
 */
export const POLL_MS = 3000

interface WarehouseState extends Resource<WarehouseSnapshot> {
  byLocation: Map<string, Pallet>
  occupied: number
  free: number
}

const WarehouseContext = React.createContext<WarehouseState | null>(null)

/** One shared poller for floor state so every page sees the same snapshot. */
export function WarehouseProvider({ children }: { children: React.ReactNode }) {
  const resource = useResource(api.warehouse, { pollMs: POLL_MS })
  const pallets = resource.data?.pallets

  const value = React.useMemo<WarehouseState>(() => {
    const byLocation = new Map((pallets ?? []).map((p) => [p.location, p]))
    return {
      ...resource,
      byLocation,
      occupied: byLocation.size,
      free: STORAGE_CAPACITY - byLocation.size,
    }
  }, [resource, pallets])

  return (
    <WarehouseContext.Provider value={value}>
      {children}
    </WarehouseContext.Provider>
  )
}

export function useWarehouse() {
  const ctx = React.useContext(WarehouseContext)
  if (!ctx) throw new Error("useWarehouse must be used within WarehouseProvider")
  return ctx
}
