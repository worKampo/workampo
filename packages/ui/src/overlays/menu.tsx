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
import { Tooltip } from './tooltip'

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
          'z-50 min-w-50 max-w-(--radix-dropdown-menu-content-available-width) rounded-xl border border-border bg-surface p-1 shadow-(--shadow-pop)',
          className,
        )}
        {...props}
      />
    </DropdownMenu.Portal>
  )
}

// Not an item: who the menu is for. With `avatar` and `secondary` it lays out the avatar, the name (the
// children) and a quieter line such as the email, each on one truncated line that follows its own direction.
export function MenuHeader({
  className,
  avatar,
  secondary,
  children,
  ...props
}: ComponentProps<typeof DropdownMenu.Label> & { avatar?: ReactNode; secondary?: ReactNode }) {
  return (
    <DropdownMenu.Label
      className={cx(
        'px-2.5 py-2 text-body font-medium text-text',
        !!avatar && 'flex items-center gap-2.5',
        className,
      )}
      {...props}
    >
      {avatar ? (
        <>
          {avatar}
          <div className="w-0 min-w-0 grow">
            <div dir="auto" className="truncate">
              {children}
            </div>
            {secondary && (
              <div dir="auto" className="truncate text-xs font-normal text-text-2">
                {secondary}
              </div>
            )}
          </div>
        </>
      ) : (
        children
      )}
    </DropdownMenu.Label>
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
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />,
  monitor: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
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
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20a8 8 0 0 1 16 0" />
    </>
  ),
  logout: <path d="M10 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M15 8l4 4-4 4M19 12H9" />,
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

// Inside a `row` group the options are segments of one line, not menu lines.
const RowContext = createContext(false)

// `row`: the icon and the visible label on the left, the options as a segmented control on the right.
export function MenuRadioGroup({
  label,
  row = false,
  icon,
  children,
  ...props
}: ComponentProps<typeof DropdownMenu.RadioGroup> & {
  label: ReactNode
  row?: boolean
  icon?: ReactNode
}) {
  const labelId = useId()

  if (!row)
    return (
      <>
        <DropdownMenu.Label id={labelId} className="px-2.5 py-1.5 text-xs font-medium text-text-2">
          {label}
        </DropdownMenu.Label>
        <DropdownMenu.RadioGroup aria-labelledby={labelId} {...props}>
          {children}
        </DropdownMenu.RadioGroup>
      </>
    )

  return (
    <DropdownMenu.RadioGroup
      aria-labelledby={labelId}
      className="flex min-h-9 items-center gap-2 px-2.5 text-body text-text-1 pointer-coarse:min-h-11"
      {...props}
    >
      {icon}
      <DropdownMenu.Label id={labelId} className="grow">
        {label}
      </DropdownMenu.Label>
      <div className="inline-flex gap-0.5 rounded-lg border border-border bg-muted p-0.5">
        <RowContext value>{children}</RowContext>
      </div>
    </DropdownMenu.RadioGroup>
  )
}

// ← → move inside the segments of the same group, wrapping; ↑ ↓ go through every option one by one, as the
// menu's lines (Radix moves focus on a timer, so it is done here to stay in step with the key).
function moveInRow(event: KeyboardEvent<HTMLElement>) {
  const here = event.currentTarget
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    const segments = [...(here.parentElement?.children ?? [])] as HTMLElement[]
    const next = segments.indexOf(here) + (event.key === 'ArrowRight' ? 1 : -1)
    event.preventDefault()
    segments[(next + segments.length) % segments.length]?.focus()
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    // `here` may be busy (disabled): find it among all the items, then step to the next enabled one.
    const items = [
      ...(here
        .closest('[role="menu"]')
        ?.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemradio"]') ?? []),
    ]
    const step = event.key === 'ArrowDown' ? 1 : -1
    let next = items.indexOf(here) + step
    while (items[next]?.hasAttribute('data-disabled')) next += step
    event.preventDefault()
    items[next]?.focus()
  }
}

const spinner = (
  <svg
    aria-hidden="true"
    viewBox="0 0 16 16"
    className="absolute size-3 animate-spin text-info motion-reduce:animate-none"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
  >
    <path d="M8 2a6 6 0 1 0 6 6" strokeLinecap="round" />
  </svg>
)

export function MenuRadioItem({
  className,
  busy = false,
  disabled,
  children,
  tooltip,
  onSelect,
  onKeyDown,
  ...props
}: ComponentProps<typeof DropdownMenu.RadioItem> & { busy?: boolean; tooltip?: string }) {
  const row = useContext(RowContext)
  const { container } = useContext(MenuScopeContext)
  const item = (
    <DropdownMenu.RadioItem
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      // Forced colours drop the check mark's contrast cues; the outline marks the chosen option (ticket 208).
      // outline-solid, not outline: itemClassName's outline-none sets the outline style to none.
      className={cx(
        row
          ? cx(
              'group relative inline-flex h-7 min-w-8 cursor-default items-center justify-center gap-1.5 rounded-md px-2 text-xs text-text-2 outline-none select-none',
              'pointer-coarse:h-9 pointer-coarse:min-w-10',
              'data-highlighted:bg-surface-hover focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ui',
              'aria-checked:border aria-checked:border-border-hard aria-checked:bg-surface aria-checked:font-semibold aria-checked:text-text aria-checked:shadow-sm',
              'data-disabled:cursor-progress data-disabled:text-text-3',
            )
          : itemClassName,
        'forced-colors:aria-checked:outline-solid',
        className,
      )}
      onSelect={(event) => {
        // The settings are changed with the menu open.
        if (row) event.preventDefault()
        onSelect?.(event)
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (row && !event.defaultPrevented) moveInRow(event)
      }}
      {...props}
    >
      {row ? (
        <>
          {busy && spinner}
          <span className="group-aria-busy:opacity-0">{children}</span>
        </>
      ) : (
        <>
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
        </>
      )}
    </DropdownMenu.RadioItem>
  )

  return tooltip ? (
    <Tooltip content={tooltip} side={row ? 'top' : undefined} hideOnTouch container={container}>
      {item}
    </Tooltip>
  ) : (
    item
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
