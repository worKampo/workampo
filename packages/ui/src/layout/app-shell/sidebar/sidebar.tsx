import { useCallback, useMemo } from 'react'
import { cx } from '../../../_shared/cx'
import { MenuScope } from '../../../overlays/overlays'
import { MenuHostContext, PlaceContext } from '../app-shell.place-context'
import { navList } from '../app-shell.styles'
import type { AppShellLabels, Slots } from '../app-shell.types'
import { TopRow } from '../top-row/top-row'
import { HeaderButton, type HeaderButtonState } from './sidebar.header-button'
import { useRailPeek } from './sidebar.hook'
import { useToggleShortcut } from './sidebar.shortcut'

// The desktop sidebar. Collapsed, it is a rail that floats open over the page on a resting mouse, on keyboard
// focus, on «Desplegar» (hover: none) and while a menu inside it is open. Releasing or pinning changes it at once.
export function Sidebar({
  labels,
  collapsed,
  onCollapsedChange,
  company,
  home,
  tools,
  search,
  notifications,
  nav,
  user,
  recent,
}: Slots & {
  labels: AppShellLabels
  collapsed: boolean
  onCollapsedChange: (collapsed: boolean) => void
}) {
  const peek = useRailPeek(collapsed)
  const { rail, floating } = peek
  const { settle, onMenuOpenChange } = peek

  const release = useCallback(() => {
    settle()
    onCollapsedChange(true)
  }, [settle, onCollapsedChange])
  const pin = useCallback(() => onCollapsedChange(false), [onCollapsedChange])
  useToggleShortcut(collapsed ? pin : release)

  const host = useMemo(() => ({ onOpenChange: onMenuOpenChange }), [onMenuOpenChange])
  const pinned: HeaderButtonState = floating ? 'pin' : 'unpin'
  const state = rail ? 'expand' : pinned
  const act = { expand: peek.unfold, pin, unpin: release }[state]

  return (
    <aside
      {...peek.handlers}
      className={cx(
        'group/sidebar sticky top-0 z-40 hidden h-dvh shrink-0 lg:block',
        collapsed ? 'w-16' : 'w-64',
      )}
    >
      <PlaceContext value={{ rail, onNavigate: peek.onNavigate }}>
        <MenuHostContext value={host}>
          <MenuScope onOpenChange={onMenuOpenChange} side="top">
            <div
              ref={peek.panel}
              className={cx(
                'flex h-full flex-col gap-4 overflow-hidden bg-chrome py-3',
                rail ? 'w-16 items-center px-2' : 'w-64 px-3',
                floating
                  ? 'absolute inset-y-0 start-0 border-e border-border shadow-(--shadow-drawer-start) rtl:shadow-(--shadow-drawer)'
                  : 'shadow-(--shadow-sidebar) rtl:shadow-(--shadow-sidebar-rtl)',
              )}
            >
              <div
                className={cx(
                  'relative flex shrink-0 items-center',
                  rail ? 'flex-col gap-2' : 'gap-1',
                )}
              >
                <div
                  className={cx(
                    !rail && 'min-w-0 grow',
                    state === 'unpin' &&
                      'can-hover:group-hover/sidebar:pe-10 can-hover:group-focus-within/sidebar:pe-10',
                  )}
                >
                  {company}
                </div>
                <HeaderButton state={state} labels={labels} onClick={act} buttonRef={peek.toggle} />
              </div>
              <nav
                aria-label={labels.navigation}
                className={cx('flex min-h-0 grow flex-col gap-4', rail && 'w-full items-center')}
              >
                <TopRow home={home} notifications={notifications} tools={tools} search={search} />
                <div
                  className={cx(
                    navList,
                    rail ? 'items-center self-stretch -mx-2 px-2' : '-mx-3 px-3',
                  )}
                >
                  {nav}
                </div>
              </nav>
              <div className={cx('flex w-full shrink-0 flex-col', rail && 'items-center')}>
                {recent}
                {user}
              </div>
            </div>
          </MenuScope>
        </MenuHostContext>
      </PlaceContext>
    </aside>
  )
}
