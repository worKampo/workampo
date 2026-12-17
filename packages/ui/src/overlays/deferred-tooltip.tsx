import { cloneElement, type ReactElement, type Ref, useLayoutEffect, useRef, useState } from 'react'
import { getLoadedTooltip, loadTooltip, type TooltipComponent } from './load-tooltip'

type Trigger = ReactElement<{
  ref?: Ref<HTMLElement>
  onPointerEnter?: (event: never) => void
  onFocus?: (event: never) => void
}>

// A Tooltip whose code (Radix) loads on the first pointer or focus over its trigger (ticket 304, ADR-0073), so it
// stays out of the first load. The trigger is remounted by the swap, so a focused one gets its focus back.
export function DeferredTooltip({ content, children }: { content: string; children: Trigger }) {
  const [Tooltip, setTooltip] = useState<TooltipComponent | undefined>(() => getLoadedTooltip())
  const trigger = useRef<HTMLElement | null>(null)
  const refocus = useRef(false)

  useLayoutEffect(() => {
    if (!Tooltip || !refocus.current) return
    refocus.current = false
    trigger.current?.focus()
  }, [Tooltip])

  const warm = (event: { type: string }) => {
    if (Tooltip) return
    const byFocus = event.type === 'focus'
    // A failed load is silent: the control works without a tooltip.
    loadTooltip().then(
      (loaded) => {
        refocus.current =
          byFocus || (trigger.current !== null && document.activeElement === trigger.current)
        setTooltip(() => loaded)
      },
      () => {},
    )
  }

  const child = cloneElement(
    children,
    Tooltip ? { ref: trigger } : { ref: trigger, onPointerEnter: warm, onFocus: warm },
  )
  return Tooltip ? <Tooltip content={content}>{child}</Tooltip> : child
}
