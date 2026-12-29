import {
  cloneElement,
  type ReactElement,
  type Ref,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { getLoadedTooltip, loadTooltip, type TooltipComponent } from '../_shared/load-tooltip'

type Trigger = ReactElement<Record<string, unknown> & { ref?: Ref<HTMLElement> }>

// A Tooltip whose code (Radix) loads on the first pointer or focus over its trigger (ticket 304, ADR-0073), so it
// stays out of the first load. The swap remounts the trigger, so a focused one gets its focus back and a press in
// progress (pointer down, Space or Enter held) never loses its element: the swap waits until the press ends, after
// its click. A touch pointer does not load it: there is no tooltip on touch.
export function DeferredTooltip({ content, children }: { content: string; children: Trigger }) {
  const [Tooltip, setTooltip] = useState<TooltipComponent | undefined>(() => getLoadedTooltip())
  const trigger = useRef<HTMLElement | null>(null)
  const refocus = useRef(false)
  const pending = useRef<TooltipComponent | undefined>(undefined)
  const pressing = useRef(false)
  // The pointer is over the trigger. The swap remounts it under a pointer that may not move again, and Radix only
  // opens on a move: the tooltip then opens by itself (N#607).
  const hovering = useRef(false)
  const openOnSwap = useRef(false)
  const endPress = useRef<(() => void) | undefined>(undefined)
  const swapTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useLayoutEffect(() => {
    if (!Tooltip || !refocus.current) return
    refocus.current = false
    // The remount leaves the focus on nothing. On something else, the person moved on before this was painted.
    const active = document.activeElement
    if (active && active !== document.body) return
    trigger.current?.focus()
  }, [Tooltip])

  useEffect(
    () => () => {
      endPress.current?.()
      pending.current = undefined
      clearTimeout(swapTimer.current)
    },
    [],
  )

  const swapIfIdle = () => {
    if (!pending.current || pressing.current) return
    // After the click that ends the press. A press that starts before the timer fires keeps the swap pending:
    // its end schedules it again.
    swapTimer.current = setTimeout(() => {
      const loaded = pending.current
      if (!loaded || pressing.current) return
      pending.current = undefined
      // Focus goes back only if the trigger still has it: the person may have tabbed away meanwhile.
      const active = document.activeElement
      refocus.current = trigger.current?.contains(active) ?? false
      openOnSwap.current = hovering.current
      setTooltip(() => loaded)
    }, 0)
  }

  const warm = () => {
    if (Tooltip) return
    // A failed load is silent: the control works without a tooltip.
    loadTooltip().then(
      (loaded) => {
        pending.current = loaded
        swapIfIdle()
      },
      () => {},
    )
  }

  const pointerDown = () => {
    endPress.current?.()
    pressing.current = true
    const end = () => {
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      endPress.current = undefined
      pressing.current = false
      swapIfIdle()
    }
    endPress.current = () => {
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      endPress.current = undefined
      pressing.current = false
    }
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  const keyDown = (event: { key: string }) => {
    if (event.key === ' ' || event.key === 'Enter') pressing.current = true
  }
  const keyEnd = () => {
    pressing.current = false
    swapIfIdle()
  }

  const child = cloneElement(
    children,
    Tooltip
      ? { ref: trigger }
      : {
          ref: trigger,
          onPointerEnter: (event: { pointerType: string }) => {
            if (event.pointerType === 'touch') return
            hovering.current = true
            warm()
          },
          onPointerLeave: () => {
            hovering.current = false
          },
          onFocus: warm,
          onPointerDown: pointerDown,
          onKeyDown: keyDown,
          onKeyUp: keyEnd,
          onBlur: keyEnd,
        },
  )
  if (!Tooltip) return child

  return (
    <Tooltip content={content} defaultOpen={openOnSwap.current}>
      {child}
    </Tooltip>
  )
}
