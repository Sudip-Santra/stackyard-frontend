import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface SidePanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Small uppercase label above the title, e.g. "New pallet". */
  eyebrow?: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
  /** Rendered at the right of the header, before the close button. */
  headerAside?: React.ReactNode
  footer?: React.ReactNode
  children: React.ReactNode
  className?: string
}

/**
 * Create / edit / view surface used across the app instead of modals.
 * Desktop: slides in from the right. Mobile: rises from the bottom to 72%
 * of the viewport, with the body scrolling when content is taller.
 */
export function SidePanel({
  open,
  onOpenChange,
  eyebrow,
  title,
  description,
  headerAside,
  footer,
  children,
  className,
}: SidePanelProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop
          className={cn(
            "fixed inset-0 z-50 bg-black/25 backdrop-blur-[1.5px] transition-opacity duration-300",
            "data-ending-style:opacity-0 data-starting-style:opacity-0"
          )}
        />
        <DialogPrimitive.Popup
          data-slot="side-panel"
          className={cn(
            "fixed z-50 flex flex-col bg-background text-xs/relaxed text-foreground shadow-2xl outline-none",
            "transition-transform duration-[380ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:duration-250",
            // mobile: bottom sheet at 60% height
            "inset-x-0 bottom-0 h-[72svh] border-t",
            "data-ending-style:translate-y-full data-starting-style:translate-y-full",
            // desktop: right panel
            "md:inset-x-auto md:inset-y-0 md:right-0 md:h-full md:w-[500px] md:border-t-0 md:border-l",
            "md:data-ending-style:translate-x-full md:data-ending-style:translate-y-0 md:data-starting-style:translate-x-full md:data-starting-style:translate-y-0",
            className
          )}
        >
          <div
            aria-hidden
            className="mx-auto mt-2 h-1 w-9 shrink-0 bg-foreground/15 md:hidden"
          />
          <header className="flex shrink-0 items-start gap-3 border-b px-4 pt-3 pb-3 md:px-5 md:pt-5 md:pb-4">
            <div className="min-w-0 flex-1">
              {eyebrow && (
                <div className="mb-1 text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                  {eyebrow}
                </div>
              )}
              <DialogPrimitive.Title className="truncate text-base font-semibold tracking-tight">
                {title}
              </DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            {headerAside}
            <DialogPrimitive.Close
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="-mt-1 -mr-1.5"
                />
              }
            >
              <XIcon />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
          </header>
          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 md:px-5">
            {children}
          </div>
          {footer && (
            <footer className="flex shrink-0 items-center justify-end gap-2 border-t bg-muted/30 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-5">
              {footer}
            </footer>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

/** Label/value pair used in "view" panels. */
export function DetailList({ children }: { children: React.ReactNode }) {
  return <dl className="divide-y border">{children}</dl>
}

export function DetailRow({
  label,
  children,
  mono,
}: {
  label: React.ReactNode
  children: React.ReactNode
  mono?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-3 py-2">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "min-w-0 truncate text-right font-medium",
          mono && "font-mono text-[11px]"
        )}
      >
        {children}
      </dd>
    </div>
  )
}

export function PanelSection({
  title,
  children,
  className,
}: {
  title?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn("space-y-2", className)}>
      {title && (
        <h3 className="text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
          {title}
        </h3>
      )}
      {children}
    </section>
  )
}
