import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { type ComponentProps, useContext } from 'react'
import { cx } from '../../../../_shared/cx'
import { MenuScopeContext } from '../../../../_shared/menu-scope'
import { Tooltip } from '../../../tooltip/tooltip'
import { menuItemClassName } from '../../item/_shared/menu-item-class'
import { MenuRadioRowContext } from './menu-radio-context'
import { MenuRadioIcons } from './menu-radio-icons'
import { moveInRow } from './menu-radio-keys'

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
  const row = useContext(MenuRadioRowContext)
  const { container } = useContext(MenuScopeContext)
  const item = (
    <DropdownMenu.RadioItem
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      // Forced colours drop the check mark's contrast cues; the outline marks the chosen option (ticket 208).
      // outline-solid, not outline: menuItemClassName's outline-none sets the outline style to none.
      className={cx(
        row
          ? cx(
              'group relative inline-flex h-7 min-w-8 cursor-default items-center justify-center gap-1.5 rounded-md px-2 text-xs text-text-2 outline-none select-none',
              'pointer-coarse:h-9 pointer-coarse:min-w-10',
              'data-highlighted:bg-surface-hover focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ui',
              'aria-checked:border aria-checked:border-border-hard aria-checked:bg-surface aria-checked:font-semibold aria-checked:text-text aria-checked:shadow-sm',
              'data-disabled:cursor-progress data-disabled:text-text-3',
            )
          : menuItemClassName,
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
          {busy && <MenuRadioIcons.Spinner />}
          <span className="group-aria-busy:opacity-0">{children}</span>
        </>
      ) : (
        <>
          {/* The empty box keeps the unchecked labels aligned with the checked one. */}
          <span aria-hidden="true" className="size-4 shrink-0">
            <DropdownMenu.ItemIndicator>
              <MenuRadioIcons.Check />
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
