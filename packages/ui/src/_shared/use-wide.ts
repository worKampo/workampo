import { useEffect, useState } from 'react'

const WIDE = '(min-width: 1024px)'

const matches = () => !window.matchMedia || window.matchMedia(WIDE).matches

// True from 1024 px up; true where `matchMedia` is missing (jsdom).
export function useWide(): boolean {
  const [wide, setWide] = useState(matches)

  useEffect(() => {
    if (!window.matchMedia) return
    const query = window.matchMedia(WIDE)
    const update = () => setWide(query.matches)
    update()
    query.addEventListener('change', update)

    return () => query.removeEventListener('change', update)
  }, [])

  return wide
}
