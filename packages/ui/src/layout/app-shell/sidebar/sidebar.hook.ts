import {
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useLastInput } from './sidebar.use-last-input'

const HOVER_DELAY = 300

// Whether the collapsed sidebar floats open over the page (a resting mouse, keyboard focus, «Desplegar»,
// a menu inside it open) and the handlers of its `aside`, which keep that state.
export function useRailPeek(collapsed: boolean) {
  const [hovered, setHovered] = useState(false)
  const [keyboardFocus, setKeyboardFocus] = useState(false)
  // Esc folds the rail until the focus leaves it.
  const [escaped, setEscaped] = useState(false)
  const [menus, setMenus] = useState(0)
  const timer = useRef<number>(undefined)
  const mouseInside = useRef(false)
  const panel = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const input = useLastInput()

  const floating = collapsed && (hovered || menus > 0 || (keyboardFocus && !escaped))
  const rail = collapsed && !floating

  useEffect(() => () => window.clearTimeout(timer.current), [])

  // A tap outside folds what «Desplegar» opened.
  useEffect(() => {
    if (!floating) return
    const fold = (event: PointerEvent) =>
      panel.current?.contains(event.target as Node) || setHovered(false)
    document.addEventListener('pointerdown', fold)
    return () => document.removeEventListener('pointerdown', fold)
  }, [floating])

  const onMenuOpenChange = useCallback(
    (open: boolean) => setMenus((count) => count + (open ? 1 : -1)),
    [],
  )

  const hoverLater = (next: boolean) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setHovered(next), HOVER_DELAY)
  }

  const handlers = {
    onPointerEnter: (event: ReactPointerEvent) => {
      if (event.pointerType !== 'mouse') return
      mouseInside.current = true
      hoverLater(true)
    },
    onPointerLeave: (event: ReactPointerEvent) => {
      if (event.pointerType !== 'mouse') return
      mouseInside.current = false
      hoverLater(false)
    },
    // React bubbles focus from portals too, so a menu's focus counts as inside.
    onFocus: () => setKeyboardFocus(input.current === 'keyboard'),
    onBlur: (event: FocusEvent<HTMLElement>) => {
      if (event.currentTarget.contains(event.relatedTarget)) return
      setKeyboardFocus(false)
      setEscaped(false)
    },
    onKeyDown: (event: KeyboardEvent) => {
      // An open menu takes the first Esc and prevents its default.
      if (event.key !== 'Escape' || event.defaultPrevented || !floating) return
      window.clearTimeout(timer.current)
      setHovered(false)
      setEscaped(true)
      // The folded rail hides this button where the mouse can hover.
      if (event.target === toggle.current)
        panel.current?.querySelector<HTMLElement>('a[href]')?.focus()
    },
  }

  return {
    floating,
    rail,
    panel,
    toggle,
    handlers,
    onMenuOpenChange,
    // «Desplegar»: opens the rail over the page.
    unfold: () => setHovered(true),
    // Folded under the mouse, the rail stays open until the mouse leaves.
    settle: () => {
      window.clearTimeout(timer.current)
      setHovered(mouseInside.current)
    },
    // On touch, choosing an item folds what «Desplegar» opened, as the side menu closes.
    onNavigate: () => input.current === 'touch' && setHovered(false),
  }
}
