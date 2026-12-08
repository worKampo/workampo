import { cx } from '../../../_shared/cx'
import { MenuScope } from '../../../overlays/overlays'
import { iconButton, navScroll } from '../app-shell.styles'
import type { AppShellLabels, Slots } from '../app-shell.types'
import { AppShellIcons } from '../icons/app-shell-icons'
import { PlaceContext } from '../place-context'
import { SearchRow } from '../search-row'
import { useRailPeek } from './sidebar.hook'

// The desktop sidebar. Collapsed, it is a rail that floats open over the page on a resting mouse, on keyboard
// focus, on «Desplegar» (hover: none) and while a menu inside it is open.
export function Sidebar({
  labels,
  collapsed,
  onCollapsedChange,
  company,
  search,
  notifications,
  nav,
  user,
}: Slots & {
  labels: AppShellLabels
  collapsed: boolean
  onCollapsedChange: (collapsed: boolean) => void
}) {
  const peek = useRailPeek(collapsed)
  const { rail, floating } = peek

  // One button that changes with the state, so the focus stays on it when the user folds or pins.
  const buttons = {
    expand: { label: labels.expand, icon: AppShellIcons.panel, act: peek.unfold },
    pin: { label: labels.pin, icon: AppShellIcons.pin, act: () => onCollapsedChange(false) },
    collapse: {
      label: labels.collapse,
      icon: AppShellIcons.panel,
      act: () => {
        peek.settle()
        onCollapsedChange(true)
      },
    },
  }
  const button = rail ? buttons.expand : buttons[collapsed ? 'pin' : 'collapse']

  return (
    <aside
      {...peek.handlers}
      className={cx(
        'sticky top-0 z-40 hidden h-dvh shrink-0 lg:block',
        collapsed ? 'w-16' : 'w-64',
      )}
    >
      <PlaceContext value={{ rail, onNavigate: peek.onNavigate }}>
        <MenuScope onOpenChange={peek.onMenuOpenChange} side="top">
          <div
            ref={peek.panel}
            className={cx(
              'flex h-full flex-col gap-4 overflow-hidden bg-chrome py-3 motion-safe:transition-all',
              rail ? 'w-16 items-center px-2' : 'w-64 px-3',
              floating
                ? 'absolute inset-y-0 start-0 border-e border-border shadow-(--shadow-drawer-start) rtl:shadow-(--shadow-drawer)'
                : 'shadow-(--shadow-sidebar) rtl:shadow-(--shadow-sidebar-rtl)',
            )}
          >
            <div className={cx('flex shrink-0 items-center', rail ? 'flex-col gap-2' : 'gap-1')}>
              <div className={rail ? undefined : 'min-w-0 grow'}>{company}</div>
              <button
                ref={peek.toggle}
                type="button"
                aria-label={button.label}
                onClick={button.act}
                className={cx(iconButton, rail && 'can-hover:hidden')}
              >
                {button.icon}
              </button>
            </div>
            <div
              className={cx(
                navScroll,
                rail ? 'items-center self-stretch -mx-2 px-2' : '-mx-3 px-3',
              )}
            >
              <SearchRow search={search} notifications={notifications} rail={rail} />
              <nav
                aria-label={labels.navigation}
                className="flex w-full flex-col items-center gap-1"
              >
                {nav}
              </nav>
            </div>
            <div className={cx('flex w-full shrink-0 flex-col', rail && 'items-center')}>
              {user}
            </div>
          </div>
        </MenuScope>
      </PlaceContext>
    </aside>
  )
}
