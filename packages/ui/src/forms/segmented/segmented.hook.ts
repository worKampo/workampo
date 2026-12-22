import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  getLoadedTooltip,
  loadTooltip,
  type TooltipComponent,
} from '../../overlays/_shared/load-tooltip'

// Loads the tooltip on the first pointer or focus over the group and swaps it in without losing a press or
// the focused option.
export function useDeferredTooltip() {
  const groupRef = useRef<HTMLDivElement>(null)
  const [Tooltip, setTooltip] = useState<TooltipComponent | undefined>(() => getLoadedTooltip())
  // Wrapping the buttons in the tooltip remounts them, so the focused option is put back once it arrives.
  const refocus = useRef<number>(-1)

  useLayoutEffect(() => {
    if (!Tooltip || refocus.current < 0) return
    const target = groupRef.current?.children[refocus.current]
    refocus.current = -1
    if (target instanceof HTMLElement && document.activeElement !== target) target.focus()
  }, [Tooltip])

  // A press in progress (pointer down, Space or Enter held) must not lose its element to the swap: its click
  // would go to a button that is no longer there. The swap waits until neither press is in progress.
  // The pointer press ends only with pointerup or pointercancel (a focus move does not end it); the keyboard
  // press ends with keyup or blur.
  const pointerPressing = useRef(false)
  const keyPressing = useRef(false)
  const pending = useRef<TooltipComponent | undefined>(undefined)
  const endPointerPress = useRef<(() => void) | undefined>(undefined)
  const swapTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(
    () => () => {
      endPointerPress.current?.()
      pending.current = undefined
      clearTimeout(swapTimer.current)
    },
    [],
  )

  const apply = (loaded: TooltipComponent) => {
    const group = groupRef.current
    const active = document.activeElement
    refocus.current =
      group && active && group.contains(active) ? Array.from(group.children).indexOf(active) : -1
    setTooltip(() => loaded)
  }

  const swapIfIdle = () => {
    const loaded = pending.current
    if (!loaded || pointerPressing.current || keyPressing.current) return
    pending.current = undefined
    // After the click that ends the press.
    swapTimer.current = setTimeout(() => apply(loaded), 0)
  }

  const press = () => {
    endPointerPress.current?.()
    pointerPressing.current = true
    const end = () => {
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      endPointerPress.current = undefined
      pointerPressing.current = false
      swapIfIdle()
    }
    endPointerPress.current = () => {
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      endPointerPress.current = undefined
      pointerPressing.current = false
    }
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  const endKeyPress = () => {
    keyPressing.current = false
    swapIfIdle()
  }

  const startKeyPress = () => {
    keyPressing.current = true
  }

  const warm = () => {
    if (Tooltip) return
    // A failed load is silent: the control works without tooltips.
    loadTooltip().then(
      (loaded) => {
        pending.current = loaded
        swapIfIdle()
      },
      () => {},
    )
  }

  return { groupRef, Tooltip, warm, press, startKeyPress, endKeyPress }
}
