import { useContext, useEffect, useId, useRef, useState } from 'react'
import { PlaceContext } from '../app-shell.place-context'
import { CompanyLink } from '../items/_shared/company-link'
import { onDisclosureKey } from './company-switcher.disclosure-keys'
import { CompanySearch, useCompanyFilter } from './company-switcher.search'
import type { WithRows } from './company-switcher.types'
import { DisclosureRow } from './rows/_shared/disclosure-row'
import { NoMatch } from './rows/_shared/no-match'

// Matches `--motion-section`: how long the rows stay mounted while they fold.
const FOLD_MS = 150

// The side menu's switcher: the company button unfolds the rows under it, inside the panel, pushing the rest.
export function CompanySwitcherDisclosure({ avatar, name, labels, rows }: WithRows) {
  const { onNavigate } = useContext(PlaceContext)
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  // The rows mount folded and open one frame later, so the unfold has something to start from.
  const [entered, setEntered] = useState(false)
  const { query, setQuery, visible, searchable } = useCompanyFilter(rows)

  useEffect(() => {
    if (!open) {
      setEntered(false)
      const timer = window.setTimeout(() => setMounted(false), FOLD_MS)
      return () => window.clearTimeout(timer)
    }
    setMounted(true)
    const frame = window.requestAnimationFrame(() => setEntered(true))
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  // Once the rows are mounted, the focus goes to the search box, else to the current company, as the menu's.
  // Not if the person moved it elsewhere meanwhile.
  const company = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const focused = useRef(false)
  useEffect(() => {
    if (!open) {
      focused.current = false
      return
    }
    if (!mounted || focused.current) return
    focused.current = true
    const doc = company.current?.ownerDocument
    const active = doc?.activeElement
    const lost = active === doc?.body || !active
    if (active !== company.current && !lost) return
    const target =
      list.current?.querySelector<HTMLElement>('[data-company-search]') ??
      list.current?.querySelector<HTMLElement>('a[aria-current="true"]') ??
      list.current?.querySelector<HTMLElement>('nav a')
    target?.focus({ preventScroll: true })
  }, [open, mounted])

  const fold = (refocus: boolean) => {
    setOpen(false)
    if (refocus) company.current?.focus()
  }

  return (
    <div className="flex flex-col gap-1">
      <CompanyLink
        ref={company}
        avatar={avatar}
        name={name}
        aria-expanded={open}
        aria-controls={mounted ? listId : undefined}
        onClick={() => setOpen(!open)}
        // Escape on the company folds the open rows, as on a row, instead of closing the panel.
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !open) return
          event.preventDefault()
          event.stopPropagation()
          fold(true)
        }}
      />
      {mounted && (
        <div
          id={listId}
          inert={!open}
          data-open={open && entered ? '' : undefined}
          className="nav-section-fold"
        >
          {/* biome-ignore lint/a11y/noStaticElementInteractions: the keys of its rows and search box, which bubble here. */}
          <div
            ref={list}
            onKeyDown={(event) => onDisclosureKey(event, fold)}
            className="flex min-h-0 flex-col gap-1 overflow-hidden px-1"
          >
            {searchable && (
              <CompanySearch label={labels.search} value={query} onChange={setQuery} />
            )}
            {searchable && <NoMatch show={visible.length === 0}>{labels.noMatch}</NoMatch>}
            {/* Many companies scroll inside the panel, at most half the window, so the menu stays below. */}
            <nav
              aria-label={labels.list}
              className="-m-1 flex side-list-height flex-col gap-1 overflow-y-auto p-1"
            >
              {visible.map((row) => (
                <DisclosureRow key={row.key} row={row} onNavigate={onNavigate} />
              ))}
            </nav>
          </div>
        </div>
      )}
    </div>
  )
}
