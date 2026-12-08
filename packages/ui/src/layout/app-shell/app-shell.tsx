import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { cx } from '../../_shared/cx'
import { SkipLink } from '../skip-link'
import { iconButton, navScroll } from './app-shell.styles'
import type { AppShellLabels, Slots } from './app-shell.types'
import { AppShellIcons } from './icons/app-shell-icons'
import { PlaceContext } from './place-context'
import { SearchRow } from './search-row'
import { SideMenu } from './side-menu/side-menu'
import { Sidebar } from './sidebar/sidebar'

const LG = '(min-width: 64rem)'

// docs/design/patterns.md, "App shell": sidebar 256 / rail 64 on chrome, topbar 56 and a 280 side menu below 1024.
export function AppShell({
  labels,
  collapsed,
  onCollapsedChange,
  topbar,
  children,
  ...slots
}: Slots & {
  labels: AppShellLabels
  collapsed: boolean
  onCollapsedChange: (collapsed: boolean) => void
  /** What the topbar shows after «Abrir menú»: TopbarCompany. */
  topbar?: ReactNode
  children: ReactNode
}) {
  const [navOpen, setNavOpen] = useState(false)
  const openNav = useRef<HTMLButtonElement>(null)
  const closeNav = useCallback(() => setNavOpen(false), [])

  useEffect(() => {
    if (!navOpen || !window.matchMedia) return
    const wide = window.matchMedia(LG)
    const close = () => wide.matches && setNavOpen(false)
    close()
    wide.addEventListener('change', close)
    return () => wide.removeEventListener('change', close)
  }, [navOpen])

  return (
    <div className="flex min-h-dvh">
      <SkipLink targetId="content">{labels.skipToContent}</SkipLink>

      <Sidebar
        labels={labels}
        collapsed={collapsed}
        onCollapsedChange={onCollapsedChange}
        {...slots}
      />

      <div className="flex min-w-0 grow flex-col px-safe">
        <header className="sticky top-0 z-40 bg-chrome pt-safe lg:hidden">
          <div className="flex h-14 items-center gap-2 ps-1.5 pe-3">
            <button
              ref={openNav}
              type="button"
              aria-label={labels.openNav}
              aria-haspopup="dialog"
              aria-expanded={navOpen}
              onClick={() => setNavOpen(true)}
              className={iconButton}
            >
              {AppShellIcons.menu}
            </button>
            <PlaceContext value={{ rail: true }}>
              {topbar}
              {slots.notifications}
            </PlaceContext>
          </div>
        </header>
        {navOpen && (
          <SideMenu label={labels.navDialog} onClose={closeNav} opener={openNav}>
            <PlaceContext value={{ rail: false, onNavigate: closeNav }}>
              <div className="flex shrink-0 items-center gap-1">
                <div className="min-w-0 grow">{slots.company}</div>
                <button
                  type="button"
                  aria-label={labels.closeNav}
                  onClick={closeNav}
                  className={iconButton}
                >
                  {AppShellIcons.close}
                </button>
              </div>
              <div className={cx(navScroll, '-mx-3 px-3')}>
                <SearchRow search={slots.search} notifications={slots.notifications} />
                <nav aria-label={labels.navigation} className="flex flex-col gap-1">
                  {slots.nav}
                </nav>
              </div>
              <div className="flex shrink-0 flex-col">{slots.user}</div>
            </PlaceContext>
          </SideMenu>
        )}

        <main
          id="content"
          tabIndex={-1}
          className="mx-auto flex w-full max-w-220 flex-col gap-6 px-4 pt-6 pb-16 outline-none max-sm:px-3 max-sm:pt-4 sm:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  )
}
