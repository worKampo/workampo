import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useRef,
  useState,
} from 'react'
import { cx } from '../../../../_shared/cx'
import { MenuScopeContext } from '../../../../_shared/menu-scope'
import { menuItemClassName } from '../../item/_shared/menu-item-class'
import { SubIcons } from '../sub-icons'

// Radix closes the whole menu on Escape in a submenu; here Escape closes only the submenu and the focus
// goes back to its trigger.
const SubContext = createContext<{ close: () => void; trigger: RefObject<HTMLDivElement | null> }>({
  close: () => {},
  trigger: { current: null },
})

export function MenuSub({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLDivElement>(null)

  return (
    <SubContext value={{ close: () => setOpen(false), trigger }}>
      <DropdownMenu.Sub open={open} onOpenChange={setOpen}>
        {children}
      </DropdownMenu.Sub>
    </SubContext>
  )
}

// An item that opens a submenu: its icon, its label and a chevron.
export function MenuSubTrigger({
  className,
  icon,
  children,
  ...props
}: ComponentProps<typeof DropdownMenu.SubTrigger> & { icon?: ReactNode }) {
  const { trigger } = useContext(SubContext)

  return (
    <DropdownMenu.SubTrigger
      ref={trigger}
      className={cx(menuItemClassName, 'data-[state=open]:bg-surface-hover', className)}
      {...props}
    >
      {icon}
      <span className="grow">{children}</span>
      {SubIcons.chevron}
    </DropdownMenu.SubTrigger>
  )
}

export function MenuSubContent({
  className,
  ...props
}: ComponentProps<typeof DropdownMenu.SubContent>) {
  const scope = useContext(MenuScopeContext)
  const { close, trigger } = useContext(SubContext)

  return (
    <DropdownMenu.Portal container={scope.container}>
      <DropdownMenu.SubContent
        sideOffset={4}
        collisionPadding={8}
        onEscapeKeyDown={(event) => {
          event.preventDefault()
          close()
          trigger.current?.focus()
        }}
        className={cx(
          'z-50 min-w-50 max-w-(--radix-dropdown-menu-content-available-width) rounded-xl border border-border bg-surface p-1 shadow-(--shadow-pop) menu-side motion-safe:animate-menu',
          className,
        )}
        {...props}
      />
    </DropdownMenu.Portal>
  )
}
