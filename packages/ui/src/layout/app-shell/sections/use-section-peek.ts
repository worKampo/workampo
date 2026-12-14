import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

const UNFOLD_DELAY = 300
const FOLD_DELAY = 250

// A closed section unfolds under a resting mouse and folds when it leaves the section and its options. Mouse only:
// touch and keyboard focus never peek. A peek is not what the person decided, so nothing here is remembered.
export function useSectionPeek(closed: boolean) {
  const [peeking, setPeeking] = useState(false)
  const timer = useRef<number>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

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
      if (peeking) window.clearTimeout(timer.current)
      else if (closed) later(true, UNFOLD_DELAY)
    },
    onPointerLeave: (event: ReactPointerEvent) => {
      if (event.pointerType !== 'mouse') return
      if (peeking) later(false, FOLD_DELAY)
      else window.clearTimeout(timer.current)
    },
  }

  return { peeking, handlers, stop }
}
