import { useEffect, useLayoutEffect, useRef } from 'react'

// When the list empties under the focus (a bulk action deleted the last rows), the table and its bar go with the
// focused control: the focus moves to «No results», its button if it has one, never to the body. Kept by the list,
// which stays mounted. A blur with no next target (the focused control removed) still counts as inside.
export function useEmptyFocus(empty: boolean) {
  const content = useRef<HTMLDivElement>(null)
  const target = useRef<HTMLDivElement>(null)
  const inside = useRef(false)

  useEffect(() => {
    const area = content.current
    if (!area) return
    const enter = () => {
      inside.current = true
    }
    const leave = (event: FocusEvent) => {
      const next = event.relatedTarget
      if (next instanceof Node && !area.contains(next)) inside.current = false
    }
    area.addEventListener('focusin', enter)
    area.addEventListener('focusout', leave)

    return () => {
      area.removeEventListener('focusin', enter)
      area.removeEventListener('focusout', leave)
    }
  }, [])

  // And the other way: the button that undoes the filters, or reaches further, goes with «No results».
  const wasEmpty = useRef(empty)
  useLayoutEffect(() => {
    const filled = wasEmpty.current && !empty
    wasEmpty.current = empty
    if (!(empty || filled) || !inside.current) return
    // The focus already somewhere (the person moved it): left alone.
    // On the content itself it was put here, while what was asked for loaded.
    const held = document.activeElement
    if (held && held !== document.body && held !== content.current) return
    if (filled) return content.current?.focus()
    const button = target.current?.querySelector<HTMLElement>('button')
    ;(button ?? target.current)?.focus()
  }, [empty])

  return { content, empty: target }
}
