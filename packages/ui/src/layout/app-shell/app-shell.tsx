import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { cx } from '../../_shared/cx'
import { SkipLink } from '../skip-link/skip-link'
import { PlaceContext } from './app-shell.place-context'
import { iconButton, navList } from './app-shell.styles'
import type { AppShellLabels, Slots } from './app-shell.types'
import { AppShellIcons } from './app-shell-icons'
import { PageWidthContext, pageWidthStyle } from './page-width/page-width'
import { SideMenu } from './side-menu/side-menu'
import { Sidebar } from './sidebar/sidebar'
import { TopRow } from './top-row/top-row'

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
  const [pageWidth, setPageWidth] = useState<number | null>(null)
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
            <PlaceContext value={{ rail: false, menu: true, onNavigate: closeNav }}>
              <div className="flex shrink-0 items-start gap-1">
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
              <nav aria-label={labels.navigation} className="flex min-h-0 grow flex-col gap-4">
                <TopRow
                  home={slots.home}
                  notifications={slots.notifications}
                  tools={slots.tools}
                  search={slots.search}
                />
                <div className={cx(navList, '-mx-3 px-3')}>{slots.nav}</div>
              </nav>
              <div className="flex shrink-0 flex-col">
                {slots.recent}
                {slots.user}
              </div>
            </PlaceContext>
          </SideMenu>
        )}

        <main
          id="content"
          tabIndex={-1}
          style={pageWidth === null ? undefined : pageWidthStyle(pageWidth)}
          className={cx(
            'mx-auto flex w-full grow flex-col gap-6 px-4 pt-6 pb-16 outline-none max-sm:px-3 max-sm:pt-4 sm:px-8',
            pageWidth === null && 'max-w-220',
          )}
        >
          <PageWidthContext value={setPageWidth}>{children}</PageWidthContext>
        </main>
      </div>
    </div>
  )
}
