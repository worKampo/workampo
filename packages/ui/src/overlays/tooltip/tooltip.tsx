import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { cx } from '../../_shared/cx'

// Whether the pointer is on one of the two, or inside the box that holds both (the way from one to the other).
function isOver(event: PointerEvent, [trigger, bubble]: (Element | null)[]) {
  const { target, clientX: x, clientY: y } = event
  if (target instanceof Node && (trigger?.contains(target) || bubble?.contains(target))) return true
  if (!trigger || !bubble) return false
  const [a, b] = [trigger.getBoundingClientRect(), bubble.getBoundingClientRect()]
  if (a.width === 0 || b.width === 0) return false

  return (
    x >= Math.min(a.left, b.left) &&
    x <= Math.max(a.right, b.right) &&
    y >= Math.min(a.top, b.top) &&
    y <= Math.max(a.bottom, b.bottom)
  )
}

// docs/design/components.md, "Inverted surfaces": ink background, 12/16, padding 6 8, radius 8, 6 px gap.
export function Tooltip({
  content,
  side = 'bottom',
  disabled = false,
  forceOpen = false,
  hideOnTouch = false,
  openOnPress = false,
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
  // A press opens it too, where Radix would close it: for a trigger that is only a text, which on touch has no hover.
  openOnPress?: boolean
  // Open on mount, for a trigger the pointer is already over (`DeferredTooltip`); it closes as any other.
  defaultOpen?: boolean
  // Where it portals (default body); inside a modal dialog it must be the dialog's own container.
  container?: HTMLElement | null | undefined
  children: ReactNode
}) {
  // Controlled, so a tooltip re-enabled while hovered does not pop up without a new interaction.
  const [open, setOpen] = useState(defaultOpen)
  if (disabled && open) setOpen(false)
  const trigger = useRef<HTMLButtonElement | null>(null)
  // A modal dialog and a popover are above the body: a tooltip of something inside one portals into it, or it would not be seen.
  const [dialog, setDialog] = useState<HTMLElement | null>(null)
  const attach = useCallback((element: HTMLButtonElement | null) => {
    trigger.current = element
    setDialog(element?.closest<HTMLElement>('dialog, [popover]') ?? null)
  }, [])
  const bubble = useRef<HTMLDivElement>(null)
  // Opened on mount, Radix saw no pointer enter the trigger, so it may see none leave it: the first move away from
  // the trigger, the tooltip and the gap between them closes it.
  useEffect(() => {
    if (!defaultOpen) return
    const leave = (event: PointerEvent) => {
      if (isOver(event, [trigger.current, bubble.current])) return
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
        <TooltipPrimitive.Trigger
          ref={attach}
          asChild
          {...(openOnPress && {
            // Prevented, so Radix does not close it on the same press.
            onClick: (event) => {
              event.preventDefault()
              setOpen(!disabled)
            },
          })}
        >
          {children}
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal container={container ?? dialog}>
          <TooltipPrimitive.Content
            ref={bubble}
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
