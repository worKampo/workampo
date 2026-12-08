import { useCallback, useState } from 'react'

// A callback ref: showing the tooltip remounts the link, so each new name element is measured anew.
export function useIsCut() {
  const [cut, setCut] = useState(false)

  const ref = useCallback((element: HTMLElement | null) => {
    if (!element) return
    const measure = () => element.isConnected && setCut(element.scrollWidth > element.clientWidth)
    measure()
    // The web font widens the text without resizing its box, which the observer would miss.
    document.fonts?.ready.then(measure)
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return [cut, ref] as const
}
