import { useEffect, useRef } from 'react'

// The last input: 'keyboard' or the pointer's type. Only keyboard focus holds the rail open.
export function useLastInput() {
  const input = useRef('keyboard')

  useEffect(() => {
    const onKey = () => {
      input.current = 'keyboard'
    }
    const onPointer = (event: PointerEvent) => {
      input.current = event.pointerType
    }
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('pointerdown', onPointer, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('pointerdown', onPointer, true)
    }
  }, [])

  return input
}
