import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { useContext, useEffect, useRef, useState } from 'react'
import { Menu, MenuContent, MenuScope } from '../../../overlays/overlays'
import { MenuHostContext, PlaceContext } from '../app-shell.place-context'
import { CompanyLink } from '../items/_shared/company-link'
import { CompanySwitcherDisclosure } from './company-switcher.disclosure'
import { CompanySearch, useCompanyFilter } from './company-switcher.search'
import type { CompanySwitcherProps } from './company-switcher.types'
import { NoMatch } from './rows/_shared/no-match'
import { MenuRow } from './rows/_shared/row'
import { Skeletons } from './rows/_shared/skeletons'

// The company of the header as a menu of companies: below the header in the sidebar, beside the avatar on the
// rail (to the right, to the left in RTL). In the side menu the rows unfold inside the panel instead.
export function CompanySwitcher(props: CompanySwitcherProps) {
  const { menu } = useContext(PlaceContext)

  return menu ? <CompanySwitcherDisclosure {...props} /> : <CompanySwitcherMenu {...props} />
}

// Radix runs this when the menu opens, but its types leave it out of the dropdown's content: the focus goes
// to the search box, else to the current company, instead of the first row.
const focusIn = (content: HTMLElement) => {
  const target =
    content.querySelector<HTMLElement>('[data-company-search]') ??
    content.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]') ??
    content
  target.focus({ preventScroll: true })
}

const focusOnOpen = {
  onOpenAutoFocus: (event: Event) => {
    event.preventDefault()
    focusIn(event.currentTarget as HTMLElement)
  },
}

function CompanySwitcherMenu({
  avatar,
  name,
  tooltip,
  labels,
  rows,
  loading,
  error,
  onRetry,
  onOpenChange,
}: CompanySwitcherProps) {
  const { rail } = useContext(PlaceContext)
  const host = useContext(MenuHostContext)
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  // Opening a menu floats the rail open: the side is the one of the moment it was pressed.
  const [onRail, setOnRail] = useState(rail)
  const { query, setQuery, visible, searchable } = useCompanyFilter(rows)

  const change = (next: boolean) => {
    if (next) setOnRail(rail)
    setOpen(next)
    onOpenChange?.(next)
  }

  // The rows may arrive after the menu opened (the app asks for them then, or «Reintentar» asked again): the
  // open-time focus runs again once, if it is still on the menu itself or was lost with «Reintentar».
  const focused = useRef(false)
  const hasRows = rows !== undefined
  useEffect(() => {
    if (!open) focused.current = false
    else if (hasRows && !focused.current) {
      focused.current = true
      const doc = trigger.current?.ownerDocument
      const menu = doc?.querySelector<HTMLElement>('[role="menu"]')
      const active = doc?.activeElement
      if (menu && (active === menu || active === doc?.body || !active)) focusIn(menu)
    }
  }, [open, hasRows])

  const rtl = trigger.current?.closest('[dir]')?.getAttribute('dir') === 'rtl'
  const beside = rtl ? 'left' : 'right'
  const side = onRail ? beside : 'bottom'
  const busy = loading && !rows
  const current = rows?.find((row) => row.current)

  return (
    <MenuScope {...host} side={side}>
      <Menu open={open} onOpenChange={change}>
        <DropdownMenu.Trigger asChild>
          <CompanyLink ref={trigger} avatar={avatar} name={name} tooltip={tooltip} />
        </DropdownMenu.Trigger>
        <MenuContent
          align="start"
          aria-label={labels.list}
          aria-busy={busy || undefined}
          className="w-66 max-w-(--radix-dropdown-menu-content-available-width) overflow-hidden"
          {...focusOnOpen}
          onKeyDown={(event) => {
            if (event.key === 'Tab') change(false)
          }}
        >
          {busy && <Skeletons />}
          {error && !rows && (
            <div className="flex flex-col gap-1 p-1">
              <p role="status" className="px-2.5 py-2 text-body text-text-2">
                {labels.loadError}
              </p>
              <DropdownMenu.Item
                onSelect={(event) => {
                  event.preventDefault()
                  onRetry?.()
                }}
                className="flex h-9 cursor-default items-center rounded-lg px-2.5 text-body font-medium text-text outline-none select-none data-highlighted:bg-surface-hover pointer-coarse:h-11"
              >
                {labels.retry}
              </DropdownMenu.Item>
            </div>
          )}
          {rows && (
            <>
              {searchable && (
                <div className="p-1">
                  <CompanySearch
                    captureKeys
                    label={labels.search}
                    value={query}
                    onChange={setQuery}
                    onDown={() =>
                      trigger.current?.ownerDocument
                        .querySelector<HTMLElement>('[role="menu"] [role="menuitemradio"]')
                        ?.focus()
                    }
                  />
                </div>
              )}
              {searchable && <NoMatch show={visible?.length === 0}>{labels.noMatch}</NoMatch>}
              <DropdownMenu.RadioGroup
                value={current?.key ?? ''}
                aria-label={labels.list}
                className="menu-list-height overflow-y-auto p-1"
              >
                {visible?.map((row) => (
                  <MenuRow key={row.key} row={row} onClose={() => change(false)} />
                ))}
              </DropdownMenu.RadioGroup>
            </>
          )}
        </MenuContent>
      </Menu>
    </MenuScope>
  )
}
