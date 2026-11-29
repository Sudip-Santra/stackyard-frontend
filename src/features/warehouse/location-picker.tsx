import type { Pallet } from "@/lib/types"
import { ALL_LOCATIONS, TRANSFER_POINT } from "@/lib/warehouse"
import { cn } from "@/lib/utils"

interface LocationPickerProps {
  value: string
  onChange: (code: string) => void
  byLocation: Map<string, Pallet>
  invalid?: boolean
  id?: string
}

/** Compact 5×5 destination picker: only free storage cells are selectable. */
export function LocationPicker({
  value,
  onChange,
  byLocation,
  invalid,
  id,
}: LocationPickerProps) {
  return (
    <div
      id={id}
      role="radiogroup"
      aria-label="Destination storage location"
      aria-invalid={invalid || undefined}
      className={cn(
        "grid grid-cols-5 gap-1 border p-1.5",
        invalid ? "border-destructive" : "border-input"
      )}
    >
      {ALL_LOCATIONS.map((code) => {
        const transfer = code === TRANSFER_POINT
        const occupied = byLocation.has(code)
        const disabled = transfer || occupied
        const active = value === code
        return (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={
              transfer
                ? `${code}, transfer point, not selectable`
                : occupied
                  ? `${code}, occupied`
                  : `${code}, free`
            }
            data-location={code}
            disabled={disabled}
            onClick={() => onChange(code)}
            className={cn(
              "flex h-8 items-center justify-center border font-mono text-[11px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
              !disabled &&
                !active &&
                "border-free/40 bg-free/[0.06] text-free-foreground hover:bg-free/15",
              occupied &&
                "cursor-not-allowed border-occupied/25 bg-occupied/[0.06] text-occupied-foreground/60 line-through decoration-1",
              transfer &&
                "hatch cursor-not-allowed border-dashed border-transfer/50 text-transfer",
              active &&
                "border-primary bg-primary text-primary-foreground shadow-sm"
            )}
          >
            {code}
          </button>
        )
      })}
    </div>
  )
}
