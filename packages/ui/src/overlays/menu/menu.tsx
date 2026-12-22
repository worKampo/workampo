import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { type ReactNode, useContext, useEffect, useRef, useState } from 'react'
import { MenuScopeContext } from '../../_shared/menu-scope'
import { MenuContext } from './menu.context'

// Uncontrolled unless `open` is given: an owner that must close the menu after an async action, or keep it open
// when the action fails, controls it.
export function Menu({
  children,
  open: controlled,
  onOpenChange: changed,
}: {
  children: ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const [inner, setInner] = useState(false)
  const open = controlled ?? inner
  const setOpen = (next: boolean) => {
    setInner(next)
    changed?.(next)
  }
  const focusLast = useRef(false)
  const { onOpenChange } = useContext(MenuScopeContext)
  // Radix takes the direction from the root only: in RTL a submenu opens to the left, with ArrowLeft.
  const dir = document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr'

  // The cleanup also reports a menu unmounted while open, so the shell is never left waiting.
  useEffect(() => {
    if (!open || !onOpenChange) return
    onOpenChange(true)
    return () => onOpenChange(false)
  }, [open, onOpenChange])

  return (
    <MenuContext value={{ focusLast, open: () => setOpen(true) }}>
      {/* Non-modal: the modal one's scroll lock injects a <style> that the CSP blocks. */}
      <DropdownMenu.Root modal={false} dir={dir} open={open} onOpenChange={setOpen}>
        {children}
      </DropdownMenu.Root>
    </MenuContext>
  )
}
