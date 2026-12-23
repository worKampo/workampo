import {
  type FocusEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

const HOVER_MS = 350
// To go from the avatar to the card over the gap between them.
const LEAVE_MS = 150
const GAP = 6
const EDGE = 8

// The card shown now: only one at a time, so opening another closes it.
let closeShown: (() => void) | undefined

type Box = { top: number; bottom: number; left: number; right: number }

// Under the avatar and aligned to its start; above it when it does not fit below and there is more room there; never
// past the edge of the window.
export function placeCard(
  trigger: Box,
  { card, view, rtl }: { card: Size; view: Size; rtl: boolean },
): { side: 'top' | 'bottom'; left: number; top: number } {
  const below = view.height - trigger.bottom - GAP - EDGE
  const above = trigger.top - GAP - EDGE
  const side = card.height > below && above > below ? 'top' : 'bottom'
  const top = side === 'bottom' ? trigger.bottom + GAP : trigger.top - GAP - card.height
  const left = rtl ? trigger.right - card.width : trigger.left

  return {
    side,
    left: Math.max(EDGE, Math.min(left, view.width - card.width - EDGE)),
    top: Math.max(EDGE, Math.min(top, view.height - card.height - EDGE)),
  }
}

type Size = { width: number; height: number }

const contains = (element: Element | null, target: EventTarget | null) =>
  target instanceof Node && (element?.contains(target) ?? false)

// When the card opens and closes. By hover it opens after a moment and goes with the pointer; a press, or Enter or
// Space, pins it: it then stays until a second press, Esc, a press outside, the focus leaving, or a scroll.
export function usePersonCard() {
  const [shown, setShown] = useState<'hover' | 'pinned'>()
  const trigger = useRef<HTMLButtonElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const later = (act: () => void, wait: number) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(act, wait)
  }

  const close = useCallback(() => {
    clearTimeout(timer.current)
    // What held the focus goes away: the avatar takes it back.
    if (contains(card.current, document.activeElement))
      trigger.current?.focus({ preventScroll: true })
    setShown(undefined)
  }, [])

  const open = (how: 'hover' | 'pinned') => {
    clearTimeout(timer.current)
    if (closeShown !== close) closeShown?.()
    closeShown = close
    setShown(how)
  }

  useEffect(
    () => () => {
      clearTimeout(timer.current)
      if (closeShown === close) closeShown = undefined
    },
    [close],
  )

  const isShown = shown !== undefined
  useLayoutEffect(() => {
    if (isShown) return showCard(trigger.current, card.current)
  }, [isShown])

  // Opened by a press or a key, the card is what is read next.
  useEffect(() => {
    if (shown === 'pinned') card.current?.focus({ preventScroll: true })
  }, [shown])

  useEffect(() => {
    if (!isShown) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      // Only the card: neither the drawer it is in nor anything else behind it.
      event.preventDefault()
      event.stopPropagation()
      close()
    }
    const outside = (event: Event) => {
      if (!contains(card.current, event.target) && !contains(trigger.current, event.target)) close()
    }
    const scroll = (event: Event) => {
      if (!contains(card.current, event.target)) close()
    }
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('pointerdown', outside, true)
    window.addEventListener('scroll', scroll, true)
    window.addEventListener('resize', close)

    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('pointerdown', outside, true)
      window.removeEventListener('scroll', scroll, true)
      window.removeEventListener('resize', close)
    }
  }, [isShown, close])

  // On touch there is no hover: the tap pins it.
  const hover = {
    onPointerEnter: ({ pointerType }: ReactPointerEvent) => {
      if (pointerType === 'touch') return
      clearTimeout(timer.current)
      if (!shown) later(() => open('hover'), HOVER_MS)
    },
    onPointerLeave: ({ pointerType }: ReactPointerEvent) => {
      if (pointerType === 'touch') return
      clearTimeout(timer.current)
      if (shown === 'hover') later(close, LEAVE_MS)
    },
  }

  return {
    isShown,
    trigger,
    card,
    hover,
    press: () => (shown === 'pinned' ? close() : open('pinned')),
    // Safari gives a pressed button no focus: a focus that goes nowhere is not one that leaves.
    leave: ({ relatedTarget }: FocusEvent) => {
      if (!relatedTarget) return
      if (!contains(card.current, relatedTarget) && !contains(trigger.current, relatedTarget))
        close()
    },
  }
}

// Without popovers (jsdom, an old browser) the card stays in its place, above the page: jsdom hides one it cannot show.
export const canPop = () => 'showPopover' in HTMLElement.prototype

// In the top layer, so no scrolling box or drawer cuts it, and in its place. The position is written on the element:
// the CSP allows no style in the HTML.
function showCard(trigger: HTMLElement | null, card: HTMLElement | null) {
  if (!trigger || !card) return undefined
  if (canPop()) card.showPopover()
  const place = () => {
    const { side, left, top } = placeCard(trigger.getBoundingClientRect(), {
      card: { width: card.offsetWidth, height: card.offsetHeight },
      view: { width: document.documentElement.clientWidth, height: window.innerHeight },
      rtl: getComputedStyle(trigger).direction === 'rtl',
    })
    card.dataset.side = side
    card.style.left = `${left}px`
    card.style.top = `${top}px`
  }
  place()
  // Its content may arrive once it is open, and change its height.
  if (typeof ResizeObserver === 'undefined') return undefined
  const observer = new ResizeObserver(place)
  observer.observe(card)

  return () => observer.disconnect()
}
