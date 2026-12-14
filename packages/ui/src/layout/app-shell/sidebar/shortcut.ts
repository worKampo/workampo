import { useEffect } from 'react'

const LG = '(min-width: 64rem)'

export const isMac = () => typeof navigator !== 'undefined' && /^Mac/i.test(navigator.platform)

// Ctrl + \ (⌘ + \ on a Mac) from anywhere, at 1024 or more and while no modal dialog is open (the phone's side
// menu is one). Never with Alt (AltGr is Ctrl + Alt on Windows and types the backslash), nor with Shift. The
// Holding the keys repeats keydown: only the first toggles. The physical key counts too: on a Spanish keyboard it types «ç».
export function useToggleShortcut(toggle: () => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return
      if (event.key !== '\\' && event.code !== 'Backslash') return
      if (window.matchMedia && !window.matchMedia(LG).matches) return
      if (document.querySelector('dialog[open]')) return
      event.preventDefault()
      if (!event.repeat) toggle()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [toggle])
}
