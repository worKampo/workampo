import {
  type FocusEvent as ReactFocusEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

const UNFOLD_DELAY = 300
const FOLD_DELAY = 250

// Only keyboard focus holds a peek: a mouse click focuses the option too, but does not match `:focus-visible`.
// Where the selector is unknown, nothing holds.
function keyboardFocused(target: EventTarget) {
  try {
    return target instanceof Element && target.matches(':focus-visible')
  } catch {
    return false
  }
}

// A closed section unfolds under a resting mouse and folds when it leaves the section and its options. Mouse only:
// touch and keyboard focus never peek. A peek is not what the person decided, so nothing here is remembered.
// It ends when the menu folds to the rail (`rail`), and while keyboard focus is on an option it does not fold: it
// folds when the focus leaves, if the pointer is out by then.
export function useSectionPeek({
  closed,
  rail,
  options,
}: {
  closed: boolean
  rail: boolean
  options: RefObject<HTMLElement | null>
}) {
  const [peeking, setPeeking] = useState(false)
  const timer = useRef<number>(undefined)
  const pointerInside = useRef(false)
  const focusInOptions = useRef(false)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  useEffect(() => {
    if (!rail) return
    window.clearTimeout(timer.current)
    pointerInside.current = false
    focusInOptions.current = false
    setPeeking(false)
  }, [rail])

  const later = (next: boolean, delay: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setPeeking(next), delay)
  }

  // A click that decides the section ends the peek.
  const stop = useCallback(() => {
    window.clearTimeout(timer.current)
    setPeeking(false)
  }, [])

  const handlers = {
    onPointerEnter: (event: ReactPointerEvent) => {
      if (event.pointerType !== 'mouse') return
      pointerInside.current = true
      if (peeking) window.clearTimeout(timer.current)
      else if (closed) later(true, UNFOLD_DELAY)
    },
    onPointerLeave: (event: ReactPointerEvent) => {
      if (event.pointerType !== 'mouse') return
      pointerInside.current = false
      if (peeking && !focusInOptions.current) later(false, FOLD_DELAY)
      else window.clearTimeout(timer.current)
    },
    onFocus: (event: ReactFocusEvent) => {
      focusInOptions.current =
        (options.current?.contains(event.target) ?? false) && keyboardFocused(event.target)
    },
    onBlur: (event: ReactFocusEvent) => {
      if (!focusInOptions.current) return
      const next = event.relatedTarget
      if (next instanceof Node && options.current?.contains(next)) return
      focusInOptions.current = false
      if (peeking && !pointerInside.current) later(false, FOLD_DELAY)
    },
  }

  return { peeking, handlers, stop }
}
