import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import {
  type ComponentProps,
  createContext,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { cx } from '../_shared/cx'

// Radix opens on ArrowDown but not ArrowUp; the WAI-ARIA menu button opens on the last item with it.
type MenuContextValue = { focusLast: RefObject<boolean>; open: () => void }
const MenuContext = createContext<MenuContextValue | null>(null)

// The app shell's menus: the side menu's <dialog> is modal, so content portalled outside it is inert.
type MenuScopeValue = {
  container?: HTMLElement | null
  onOpenChange?: (open: boolean) => void
  side?: ComponentProps<typeof DropdownMenu.Content>['side']
}
const MenuScopeContext = createContext<MenuScopeValue>({})

export function MenuScope({ children, ...scope }: MenuScopeValue & { children: ReactNode }) {
  return <MenuScopeContext value={scope}>{children}</MenuScopeContext>
}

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

  // The cleanup also reports a menu unmounted while open, so the shell is never left waiting.
  useEffect(() => {
    if (!open || !onOpenChange) return
    onOpenChange(true)
    return () => onOpenChange(false)
  }, [open, onOpenChange])

  return (
    <MenuContext value={{ focusLast, open: () => setOpen(true) }}>
      {/* Non-modal: the modal one's scroll lock injects a <style> that the CSP blocks. */}
      <DropdownMenu.Root modal={false} open={open} onOpenChange={setOpen}>
        {children}
      </DropdownMenu.Root>
    </MenuContext>
  )
}

export function MenuTrigger({ onKeyDown, ...props }: ComponentProps<typeof DropdownMenu.Trigger>) {
  const menu = useContext(MenuContext)

  return (
    <DropdownMenu.Trigger
      onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
        onKeyDown?.(event)
        if (event.key !== 'ArrowUp' || !menu) return
        event.preventDefault()
        menu.focusLast.current = true
        menu.open()
      }}
      {...props}
    />
  )
}

// docs/design/components.md, "Popover and menu": surface, radius 12, padding 4, min width 200.
export function MenuContent({
  className,
  sideOffset = 4,
  align = 'end',
  ...props
}: ComponentProps<typeof DropdownMenu.Content>) {
  const menu = useContext(MenuContext)
  const scope = useContext(MenuScopeContext)

  return (
    <DropdownMenu.Portal container={scope.container}>
      <DropdownMenu.Content
        side={scope.side}
        sideOffset={sideOffset}
        align={align}
        collisionPadding={8}
        onFocus={(event) => {
          // Preventing the content's own focus skips Radix's move to the first item.
          if (!menu?.focusLast.current || event.target !== event.currentTarget) return
          menu.focusLast.current = false
          event.preventDefault()
          const items = event.currentTarget.querySelectorAll<HTMLElement>(
            '[role="menuitem"]:not([data-disabled]), [role="menuitemradio"]:not([data-disabled])',
          )
          items[items.length - 1]?.focus()
        }}
        className={cx(
          'z-50 min-w-50 rounded-xl border border-border bg-surface p-1 shadow-(--shadow-pop)',
          className,
        )}
        {...props}
      />
    </DropdownMenu.Portal>
  )
}

export function MenuHeader({ className, ...props }: ComponentProps<typeof DropdownMenu.Label>) {
  return (
    <DropdownMenu.Label
      className={cx('px-2.5 py-2 text-body font-medium text-text', className)}
      {...props}
    />
  )
}

const itemClassName = cx(
  'flex h-9 cursor-default items-center gap-2 rounded-lg px-2.5 text-body text-text-1 outline-none select-none pointer-coarse:h-11',
  'data-highlighted:bg-surface-hover data-highlighted:text-text',
  'data-disabled:cursor-not-allowed data-disabled:text-text-3',
)

// A busy item is disabled so a second select cannot run its action again; the menu stays open.
// `quiet` is for the small print at the end of a menu, such as the app's version.
export function MenuItem({
  className,
  busy = false,
  quiet = false,
  disabled,
  ...props
}: ComponentProps<typeof DropdownMenu.Item> & { busy?: boolean; quiet?: boolean }) {
  return (
    <DropdownMenu.Item
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={cx(itemClassName, quiet && 'text-xs text-text-2', className)}
      {...props}
    />
  )
}

// A group's name inside a menu, not an item: «Legal».
export function MenuLabel({ className, ...props }: ComponentProps<typeof DropdownMenu.Label>) {
  return (
    <DropdownMenu.Label
      className={cx('px-2.5 py-1.5 text-xs font-medium text-text-2', className)}
      {...props}
    />
  )
}

// An item that is a link to another site: it opens in its own tab, so the app keeps its state.
export function MenuLink({
  className,
  children,
  icon,
  ...props
}: Omit<ComponentProps<'a'>, 'target' | 'rel'> & { icon?: MenuIconName }) {
  return (
    <DropdownMenu.Item asChild>
      <a
        target="_blank"
        rel="noopener noreferrer"
        className={cx(itemClassName, className)}
        {...props}
      >
        {icon && <MenuIcon name={icon} />}
        <span className="min-w-0 grow truncate">{children}</span>
        <MenuIcon name="external" />
      </a>
    </DropdownMenu.Item>
  )
}

// Text inside a menu that can be selected with the pointer to copy it; it is not an item and takes no focus.
export function MenuText({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      className={cx('m-0 px-2.5 py-1.5 text-xs break-all text-text-2 select-text', className)}
      {...props}
    />
  )
}

// The mark of an item that is not there yet; the item itself is disabled.
export function MenuTag({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      className={cx('ms-auto rounded-md bg-surface-hover px-1.5 text-xs text-text-2', className)}
      {...props}
    />
  )
}

const ICON_PATHS = {
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h8" />
    </>
  ),
  check: <path d="m5 12 5 5 9-10" />,
  book: (
    <>
      <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" />
      <path d="M19 17H6a2 2 0 0 0-2 2" />
    </>
  ),
  spark: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />,
  flag: <path d="M5 21V4M5 4h12l-2 4 2 4H5" />,
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  document: (
    <>
      <path d="M7 3h7l5 5v13H7z" />
      <path d="M14 3v5h5" />
    </>
  ),
  external: (
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  ),
}

type MenuIconName = keyof typeof ICON_PATHS

// The icon of an item: before its text for what the item is, after it for what it does.
export function MenuIcon({ name }: { name: MenuIconName }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={cx('size-4 shrink-0', name === 'check' && 'text-pos')}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ICON_PATHS[name]}
    </svg>
  )
}

export function MenuRadioGroup({
  label,
  ...props
}: ComponentProps<typeof DropdownMenu.RadioGroup> & { label: ReactNode }) {
  const labelId = useId()

  return (
    <>
      <DropdownMenu.Label id={labelId} className="px-2.5 py-1.5 text-xs font-medium text-text-2">
        {label}
      </DropdownMenu.Label>
      <DropdownMenu.RadioGroup aria-labelledby={labelId} {...props} />
    </>
  )
}

export function MenuRadioItem({
  className,
  busy = false,
  disabled,
  children,
  ...props
}: ComponentProps<typeof DropdownMenu.RadioItem> & { busy?: boolean }) {
  return (
    <DropdownMenu.RadioItem
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      // Forced colours drop the check mark's contrast cues; the outline marks the chosen option (ticket 208).
      // outline-solid, not outline: itemClassName's outline-none sets the outline style to none.
      className={cx(itemClassName, 'forced-colors:aria-checked:outline-solid', className)}
      {...props}
    >
      {/* The empty box keeps the unchecked labels aligned with the checked one. */}
      <span aria-hidden="true" className="size-4 shrink-0">
        <DropdownMenu.ItemIndicator>
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m3.5 8.5 3 3 6-7" />
          </svg>
        </DropdownMenu.ItemIndicator>
      </span>
      {children}
    </DropdownMenu.RadioItem>
  )
}

export function MenuSeparator({
  className,
  ...props
}: ComponentProps<typeof DropdownMenu.Separator>) {
  return (
    <DropdownMenu.Separator className={cx('-mx-1 my-1 h-px bg-border', className)} {...props} />
  )
}
