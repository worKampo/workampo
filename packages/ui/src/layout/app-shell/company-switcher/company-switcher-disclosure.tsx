import { useContext, useEffect, useId, useState } from 'react'
import { CompanyLink } from '../items/company-link'
import { PlaceContext } from '../place-context'
import type { CompanySwitcherProps } from './company-switcher.types'
import { CompanySearch, useCompanyFilter } from './company-switcher-search'
import { DisclosureRow } from './rows/disclosure-row'
import { NoMatch } from './rows/no-match'
import { Skeletons } from './rows/skeletons'

// Matches `--motion-section`: how long the rows stay mounted while they fold.
const FOLD_MS = 150

// The side menu's switcher: the company button unfolds the rows under it, inside the panel, pushing the rest.
export function CompanySwitcherDisclosure({
  avatar,
  name,
  labels,
  rows,
  loading,
  error,
  onRetry,
  onOpenChange,
}: CompanySwitcherProps) {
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

  const toggle = () => {
    onOpenChange?.(!open)
    setOpen(!open)
  }

  return (
    <div className="flex flex-col gap-1">
      <CompanyLink
        avatar={avatar}
        name={name}
        aria-expanded={open}
        aria-controls={mounted ? listId : undefined}
        onClick={toggle}
      />
      {mounted && (
        <div
          id={listId}
          inert={!open}
          data-open={open && entered ? '' : undefined}
          className="nav-section-fold"
        >
          <div className="flex min-h-0 flex-col gap-1 overflow-hidden px-1">
            {loading && !rows && <Skeletons />}
            {error && !rows && (
              <div className="flex flex-col gap-1 py-1">
                <p role="status" className="px-2 py-1 text-body text-text-2">
                  {labels.loadError}
                </p>
                <button
                  type="button"
                  onClick={onRetry}
                  className="flex h-11 items-center rounded-lg px-2 text-start text-body font-medium text-text hover:bg-nav-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui"
                >
                  {labels.retry}
                </button>
              </div>
            )}
            {rows && searchable && (
              <CompanySearch label={labels.search} value={query} onChange={setQuery} />
            )}
            {visible?.length === 0 && <NoMatch>{labels.noMatch}</NoMatch>}
            {visible && (
              <nav aria-label={labels.list} className="flex flex-col gap-1">
                {visible.map((row) => (
                  <DisclosureRow key={row.key} row={row} onNavigate={onNavigate} />
                ))}
              </nav>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
