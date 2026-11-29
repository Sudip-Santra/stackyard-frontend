import * as React from "react"
import {
  ArrowDownToLineIcon,
  ArrowUpFromLineIcon,
  Loader2Icon,
  PackagePlusIcon,
} from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/confirm-dialog"
import {
  DetailList,
  DetailRow,
  PanelSection,
  SidePanel,
} from "@/components/side-panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/features/auth/auth-context"
import { ApiError, api, errorMessage } from "@/lib/api"
import { formatDateTime, formatNumber, formatRelative } from "@/lib/format"
import type { LoadInput, Pallet } from "@/lib/types"
import { hasErrors, validateLoad, type FieldErrors } from "@/lib/validation"
import { TRANSFER_POINT } from "@/lib/warehouse"
import { cn } from "@/lib/utils"

import {
  STATE_LABEL,
  STATE_TEXT,
  StateGlyph,
  locationState,
} from "./floor-grid"
import { LocationPicker } from "./location-picker"
import { useWarehouse } from "./warehouse-context"

export type StockPanel =
  | { kind: "location"; code: string }
  | { kind: "load"; code?: string; nonce: number }

/** Owns which stock panel is showing; keeps content mounted while it animates out. */
export function useStockPanels() {
  const [panel, setPanel] = React.useState<StockPanel | null>(null)
  const [open, setOpen] = React.useState(false)
  return {
    panel,
    open,
    viewLocation: (code: string) => {
      setPanel({ kind: "location", code })
      setOpen(true)
    },
    startLoad: (code?: string) => {
      setPanel({ kind: "load", code, nonce: Date.now() })
      setOpen(true)
    },
    setOpen,
  }
}

export type StockPanelsController = ReturnType<typeof useStockPanels>

export function StockPanels({
  controller,
  onChanged,
}: {
  controller: StockPanelsController
  /** Called with the affected location after a successful load/unload. */
  onChanged?: (code: string) => void
}) {
  const { panel, open, setOpen, startLoad } = controller
  return (
    <>
      <LocationPanel
        open={open && panel?.kind === "location"}
        code={panel?.kind === "location" ? panel.code : undefined}
        onOpenChange={setOpen}
        onLoadHere={(code) => startLoad(code)}
        onChanged={onChanged}
      />
      <LoadPanel
        open={open && panel?.kind === "load"}
        initialCode={panel?.kind === "load" ? panel.code : undefined}
        resetKey={panel?.kind === "load" ? panel.nonce : 0}
        onOpenChange={setOpen}
        onChanged={onChanged}
      />
    </>
  )
}

/* ------------------------------------------------------------------ */
/* View                                                               */
/* ------------------------------------------------------------------ */

function useSticky<T>(value: T | undefined) {
  const [kept, setKept] = React.useState(value)
  if (value !== undefined && value !== kept) setKept(value)
  return value ?? kept
}

function LocationPanel({
  open,
  code: liveCode,
  onOpenChange,
  onLoadHere,
  onChanged,
}: {
  open: boolean
  code?: string
  onOpenChange: (open: boolean) => void
  onLoadHere: (code: string) => void
  onChanged?: (code: string) => void
}) {
  const code = useSticky(liveCode)
  const { byLocation, data } = useWarehouse()
  const { can } = useAuth()
  const canOperate = can("stock:operate")
  const [confirming, setConfirming] = React.useState(false)

  // Keep showing the last pallet while the panel closes after an unload.
  const livePallet = code ? byLocation.get(code) : undefined
  const pallet = useSticky(open ? livePallet : undefined)
  const shownPallet = open ? livePallet : pallet
  if (!code) return null
  const state = locationState(code, shownPallet)

  const unload = async () => {
    try {
      const removed = await api.unloadPallet(code)
      toast.success(`${removed.palletNumber} returned to A1`, {
        description: `${code} is now free. The pallet has left warehouse stock.`,
      })
      onChanged?.(code)
      onOpenChange(false)
    } catch (err) {
      toast.error("Unload failed", { description: errorMessage(err) })
      throw err
    }
  }

  const footer =
    state === "occupied" && canOperate ? (
      <>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Close
        </Button>
        <Button
          variant="destructive"
          onClick={() => setConfirming(true)}
          data-testid="unload-button"
        >
          <ArrowUpFromLineIcon />
          Unload to A1
        </Button>
      </>
    ) : state !== "occupied" && canOperate ? (
      <>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Close
        </Button>
        <Button
          onClick={() => onLoadHere(state === "free" ? code : "")}
          data-testid="load-here-button"
        >
          <ArrowDownToLineIcon />
          {state === "free" ? `Load pallet to ${code}` : "Load pallet"}
        </Button>
      </>
    ) : (
      <Button variant="outline" onClick={() => onOpenChange(false)}>
        Close
      </Button>
    )

  return (
    <>
      <SidePanel
        open={open}
        onOpenChange={onOpenChange}
        eyebrow={state === "transfer" ? "Transfer point" : "Storage location"}
        title={
          <span className="flex items-center gap-2">
            <span className="font-mono">{code}</span>
            <Badge
              variant="outline"
              className={cn("gap-1.5 font-medium", STATE_TEXT[state])}
            >
              <StateGlyph state={state} className="size-2" />
              {STATE_LABEL[state]}
            </Badge>
          </span>
        }
        description={
          state === "occupied"
            ? "Pallet currently stored at this location."
            : state === "free"
              ? "Available for a pallet."
              : "Pallets enter and leave the warehouse here."
        }
        footer={footer}
      >
        {state === "occupied" && shownPallet && (
          <PalletDetails pallet={shownPallet} />
        )}
        {state === "free" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 border border-free/35 bg-free/[0.06] p-3">
              <StateGlyph state="free" className="size-3 text-free-foreground" />
              <div>
                <div className="font-medium">{code} is empty</div>
                <div className="text-muted-foreground">
                  {canOperate
                    ? "Load a pallet here to store it at this location."
                    : "No pallet is stored at this location."}
                </div>
              </div>
            </div>
          </div>
        )}
        {state === "transfer" && (
          <div className="space-y-4">
            <p className="text-muted-foreground">
              A1 is a transient point. Loading palletizes here before the
              shuttle moves the pallet to storage; unloading returns a pallet
              here and removes it from stock. Nothing is stored at A1.
            </p>
            {data && (
              <PanelSection title="Shuttle">
                <DetailList>
                  <DetailRow label="Shuttle" mono>
                    {data.shuttle.code}
                  </DetailRow>
                  <DetailRow label="Status">
                    <span className="capitalize">{data.shuttle.status}</span>
                  </DetailRow>
                  <DetailRow label="Battery">{data.shuttle.battery}%</DetailRow>
                  <DetailRow label="Position" mono>
                    {data.shuttle.position}
                  </DetailRow>
                </DetailList>
              </PanelSection>
            )}
          </div>
        )}
      </SidePanel>

      {shownPallet && (
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          tone="destructive"
          icon={<ArrowUpFromLineIcon />}
          title={`Unload ${shownPallet.palletNumber}?`}
          description={
            <>
              The shuttle moves this pallet from <b>{code}</b> to transfer point{" "}
              <b>{TRANSFER_POINT}</b>, and it leaves warehouse stock. This can't
              be undone.
            </>
          }
          confirmLabel="Unload pallet"
          onConfirm={unload}
        />
      )}
    </>
  )
}

export function PalletDetails({ pallet }: { pallet: Pallet }) {
  return (
    <div className="space-y-5">
      <div className="border p-3">
        <div className="text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
          Item
        </div>
        <div className="mt-1 text-sm font-semibold tracking-tight">
          {pallet.product}
        </div>
        <div className="mt-3 flex items-end justify-between gap-3">
          <div>
            <div className="text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
              Quantity
            </div>
            <div className="tabular text-xl font-semibold tracking-tight">
              {formatNumber(pallet.quantity)}
            </div>
          </div>
          <div className="text-right font-mono text-[11px] text-muted-foreground">
            {pallet.palletNumber}
          </div>
        </div>
      </div>
      <PanelSection title="Pallet">
        <DetailList>
          <DetailRow label="Pallet number" mono>
            {pallet.palletNumber}
          </DetailRow>
          <DetailRow label="Barcode" mono>
            {pallet.barcode}
          </DetailRow>
          <DetailRow label="Location" mono>
            {pallet.location}
          </DetailRow>
        </DetailList>
      </PanelSection>
      <PanelSection title="History">
        <DetailList>
          <DetailRow label="Loaded">
            {formatDateTime(pallet.loadedAt)}
            <span className="ml-1.5 font-normal text-muted-foreground">
              · {formatRelative(pallet.loadedAt)}
            </span>
          </DetailRow>
          <DetailRow label="Loaded by" mono>
            {pallet.loadedBy}
          </DetailRow>
        </DetailList>
      </PanelSection>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Load                                                               */
/* ------------------------------------------------------------------ */

interface LoadDraft {
  palletNumber: string
  barcode: string
  product: string
  quantity: string
  location: string
}

const emptyDraft = (location = ""): LoadDraft => ({
  palletNumber: "",
  barcode: "",
  product: "",
  quantity: "",
  location,
})

function LoadPanel({
  open,
  initialCode,
  resetKey,
  onOpenChange,
  onChanged,
}: {
  open: boolean
  initialCode?: string
  resetKey: number
  onOpenChange: (open: boolean) => void
  onChanged?: (code: string) => void
}) {
  const { byLocation, free, refresh } = useWarehouse()
  const [draft, setDraft] = React.useState<LoadDraft>(emptyDraft())
  const [errors, setErrors] = React.useState<FieldErrors<LoadInput>>({})
  const [formError, setFormError] = React.useState<string>()
  const [pending, setPending] = React.useState(false)
  const [lastKey, setLastKey] = React.useState(resetKey)

  // Fresh form each time the panel is opened.
  if (resetKey !== lastKey) {
    setLastKey(resetKey)
    setDraft(emptyDraft(initialCode))
    setErrors({})
    setFormError(undefined)
  }

  // If the chosen destination gets filled by another session, flag it.
  const destinationTaken =
    !!draft.location && byLocation.has(draft.location) && !pending

  const set =
    <K extends keyof LoadDraft>(key: K) =>
    (value: LoadDraft[K]) => {
      setDraft((d) => ({ ...d, [key]: value }))
      if (errors[key as keyof LoadInput])
        setErrors((e) => ({ ...e, [key]: undefined }))
    }

  const toInput = (): LoadInput => ({
    palletNumber: draft.palletNumber.trim().toUpperCase(),
    barcode: draft.barcode.trim(),
    product: draft.product.trim(),
    quantity: draft.quantity === "" ? NaN : Number(draft.quantity),
    location: draft.location,
  })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const input = toInput()
    const v = validateLoad(input)
    if (destinationTaken) v.location = `${draft.location} is no longer free`
    setErrors(v)
    setFormError(undefined)
    if (hasErrors(v)) return
    setPending(true)
    try {
      const pallet = await api.loadPallet(input)
      toast.success(`${pallet.palletNumber} stored at ${pallet.location}`, {
        description: "Palletized at A1 and moved by the shuttle.",
      })
      onChanged?.(pallet.location)
      onOpenChange(false)
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setErrors(err.fieldErrors as FieldErrors<LoadInput>)
      }
      if (err instanceof ApiError && err.status === 409) void refresh()
      setFormError(errorMessage(err))
      toast.error("Load failed", { description: errorMessage(err) })
    } finally {
      setPending(false)
    }
  }

  const fieldIds = {
    palletNumber: "load-pallet-number",
    barcode: "load-barcode",
    product: "load-product",
    quantity: "load-quantity",
  }

  return (
    <SidePanel
      open={open}
      onOpenChange={(o) => !pending && onOpenChange(o)}
      title="Load a Pallet"
      description="Palletize at A1, then the shuttle stores it at the destination."
      footer={
        <>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={pending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="load-form"
            disabled={pending || free === 0}
            data-testid="submit-load"
          >
            {pending ? (
              <Loader2Icon className="animate-spin" />
            ) : (
              <PackagePlusIcon />
            )}
            {pending ? "Loading…" : "Load pallet"}
          </Button>
        </>
      }
    >
      <form
        id="load-form"
        noValidate
        onSubmit={submit}
        className="space-y-4"
        aria-busy={pending}
      >
        {formError && (
          <div
            role="alert"
            className="border border-destructive/30 bg-destructive/5 px-3 py-2 text-destructive"
          >
            {formError}
          </div>
        )}
        {free === 0 && (
          <div className="border border-occupied/30 bg-occupied/5 px-3 py-2 text-occupied-foreground">
            Every storage location is occupied. Unload a pallet first.
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field data-invalid={!!errors.palletNumber}>
            <FieldLabel htmlFor={fieldIds.palletNumber}>Pallet number</FieldLabel>
            <Input
              id={fieldIds.palletNumber}
              name="palletNumber"
              placeholder="PLT-1030"
              autoComplete="off"
              autoFocus
              value={draft.palletNumber}
              onChange={(e) => set("palletNumber")(e.target.value)}
              aria-invalid={!!errors.palletNumber}
              className="font-mono uppercase placeholder:normal-case"
            />
            <FieldError>{errors.palletNumber}</FieldError>
          </Field>
          <Field data-invalid={!!errors.quantity}>
            <FieldLabel htmlFor={fieldIds.quantity}>Quantity</FieldLabel>
            <Input
              id={fieldIds.quantity}
              name="quantity"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              placeholder="0"
              value={draft.quantity}
              onChange={(e) => set("quantity")(e.target.value)}
              aria-invalid={!!errors.quantity}
              className="tabular"
            />
            <FieldError>{errors.quantity}</FieldError>
          </Field>
        </div>

        <Field data-invalid={!!errors.barcode}>
          <FieldLabel htmlFor={fieldIds.barcode}>Barcode</FieldLabel>
          <Input
            id={fieldIds.barcode}
            name="barcode"
            placeholder="Type the code"
            autoComplete="off"
            value={draft.barcode}
            onChange={(e) => set("barcode")(e.target.value)}
            aria-invalid={!!errors.barcode}
            className="font-mono"
          />
          <FieldError>{errors.barcode}</FieldError>
        </Field>

        <Field data-invalid={!!errors.product}>
          <FieldLabel htmlFor={fieldIds.product}>Item / product name</FieldLabel>
          <Input
            id={fieldIds.product}
            name="product"
            placeholder="e.g. Copper wire spools"
            value={draft.product}
            onChange={(e) => set("product")(e.target.value)}
            aria-invalid={!!errors.product}
          />
          <FieldError>{errors.product}</FieldError>
        </Field>

        <Field data-invalid={!!errors.location || destinationTaken}>
          <div className="flex items-baseline justify-between">
            <FieldLabel>Destination</FieldLabel>
            <span className="font-mono text-[11px] text-muted-foreground">
              {draft.location || "—"}
            </span>
          </div>
          <LocationPicker
            value={draft.location}
            onChange={set("location")}
            byLocation={byLocation}
            invalid={!!errors.location || destinationTaken}
          />
          {errors.location || destinationTaken ? (
            <FieldError>
              {errors.location ??
                `${draft.location} was just filled. Pick another location.`}
            </FieldError>
          ) : (
            <FieldDescription>
              {free} free location{free === 1 ? "" : "s"}. Crossed-out cells
              are occupied; A1 is the transfer point.
            </FieldDescription>
          )}
        </Field>
      </form>
    </SidePanel>
  )
}
