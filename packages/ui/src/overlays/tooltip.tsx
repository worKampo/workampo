import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { cx } from '../_shared/cx'

// docs/design/components.md, "Inverted surfaces": ink background, 12/16, padding 6 8, radius 8, 6 px gap.
export function Tooltip({
  content,
  side = 'bottom',
  disabled = false,
  forceOpen = false,
  hideOnTouch = false,
  defaultOpen = false,
  container,
  children,
}: {
  content: ReactNode
  side?: TooltipPrimitive.TooltipContentProps['side']
  // Keeps the trigger mounted while the tooltip may not open, so a focused trigger keeps its focus.
  disabled?: boolean
  // Holds it open whatever the trigger does, e.g. to confirm a click that Radix would close it on.
  forceOpen?: boolean
  // A tap focuses the trigger and would open it; on a coarse pointer there is no tooltip.
  hideOnTouch?: boolean
  // Open on mount, for a trigger the pointer is already over (`DeferredTooltip`); it closes as any other.
  defaultOpen?: boolean
  // Where it portals (default body); inside a modal dialog it must be the dialog's own container.
  container?: HTMLElement | null | undefined
  children: ReactNode
}) {
  // Controlled, so a tooltip re-enabled while hovered does not pop up without a new interaction.
  const [open, setOpen] = useState(defaultOpen)
  if (disabled && open) setOpen(false)
  const trigger = useRef<HTMLButtonElement>(null)
  // Opened on mount, Radix saw no pointer enter the trigger, so it may see none leave it: the first move outside
  // the trigger closes it.
  useEffect(() => {
    if (!defaultOpen) return
    const leave = (event: PointerEvent) => {
      if (event.target instanceof Node && trigger.current?.contains(event.target)) return
      document.removeEventListener('pointermove', leave)
      setOpen(false)
    }
    document.addEventListener('pointermove', leave)

    return () => document.removeEventListener('pointermove', leave)
  }, [defaultOpen])

  return (
    <TooltipPrimitive.Provider delayDuration={300}>
      <TooltipPrimitive.Root
        open={!disabled && (forceOpen || open)}
        onOpenChange={(next) => setOpen(!disabled && next)}
      >
        <TooltipPrimitive.Trigger ref={trigger} asChild>
          {children}
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal container={container}>
          <TooltipPrimitive.Content
            side={side}
            sideOffset={6}
            collisionPadding={8}
            className={cx(
              'z-50 max-w-xs rounded-lg bg-text px-2 py-1.5 text-xs text-bg',
              hideOnTouch && 'pointer-coarse:hidden',
            )}
          >
            {content}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  )
}
