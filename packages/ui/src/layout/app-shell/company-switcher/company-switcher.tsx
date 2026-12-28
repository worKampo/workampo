import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { useContext, useRef, useState } from 'react'
import { Menu, MenuContent, MenuScope } from '../../../overlays/overlays'
import { MenuHostContext, PlaceContext } from '../app-shell.place-context'
import { CompanyLink } from '../items/_shared/company-link'
import { CompanyName } from '../items/_shared/company-name'
import { CompanySwitcherDisclosure } from './company-switcher.disclosure'
import { CompanySearch, useCompanyFilter } from './company-switcher.search'
import type { CompanySwitcherProps, WithRows } from './company-switcher.types'
import { NoMatch } from './rows/_shared/no-match'
import { MenuRow } from './rows/_shared/row'

// The company of the header as a menu of companies: below the header in the sidebar, beside the avatar on the
// rail (to the right, to the left in RTL). In the side menu the rows unfold inside the panel instead. With one
// company, or while it is not known how many there are, it is only the name.
export function CompanySwitcher({ rows, ...props }: CompanySwitcherProps) {
  const { menu } = useContext(PlaceContext)
  if (!rows || rows.length < 2)
    return <CompanyName avatar={props.avatar} name={props.name} tooltip={props.tooltip} />

  return menu ? (
    <CompanySwitcherDisclosure {...props} rows={rows} />
  ) : (
    <CompanySwitcherMenu {...props} rows={rows} />
  )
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

function CompanySwitcherMenu({ avatar, name, tooltip, labels, rows }: WithRows) {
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
  }

  const rtl = trigger.current?.closest('[dir]')?.getAttribute('dir') === 'rtl'
  const beside = rtl ? 'left' : 'right'
  const side = onRail ? beside : 'bottom'
  const current = rows.find((row) => row.current)

  return (
    <MenuScope {...host} side={side}>
      <Menu open={open} onOpenChange={change}>
        <DropdownMenu.Trigger asChild>
          <CompanyLink ref={trigger} avatar={avatar} name={name} tooltip={tooltip} />
        </DropdownMenu.Trigger>
        <MenuContent
          align="start"
          aria-label={labels.list}
          className="w-66 max-w-(--radix-dropdown-menu-content-available-width) overflow-hidden"
          {...focusOnOpen}
          onKeyDown={(event) => {
            if (event.key === 'Tab') change(false)
          }}
        >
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
          {searchable && <NoMatch show={visible.length === 0}>{labels.noMatch}</NoMatch>}
          <DropdownMenu.RadioGroup
            value={current?.key ?? ''}
            aria-label={labels.list}
            className="menu-list-height overflow-y-auto p-1"
          >
            {visible.map((row) => (
              <MenuRow key={row.key} row={row} onClose={() => change(false)} />
            ))}
          </DropdownMenu.RadioGroup>
        </MenuContent>
      </Menu>
    </MenuScope>
  )
}
