import { type ComponentProps, type ReactNode, useContext } from 'react'
import { cx } from '../../../../_shared/cx'
import { PlaceContext } from '../../app-shell.place-context'
import { NavCount, type NavCountValue } from './nav-count'

// A link of the navigation; routers wrap it (TanStack Router: createLink(NavItem)). `count`: what waits inside.
export function NavItem({
  icon,
  label,
  current = false,
  count,
  href,
  className,
  onClick,
  ...props
}: Omit<ComponentProps<'a'>, 'children'> & {
  icon?: ReactNode
  label: string
  current?: boolean
  count?: NavCountValue | undefined
}) {
  const { rail, menu, onNavigate } = useContext(PlaceContext)

  return (
    <a
      href={href}
      aria-current={current ? 'page' : undefined}
      onClick={(event) => {
        onClick?.(event)
        onNavigate?.()
      }}
      className={cx(
        'flex items-center gap-3 rounded-lg text-body hover:text-text',
        menu ? 'h-11' : 'h-9 max-lg:h-11',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui',
        // No background: a mark at the panel's edge (navScroll positions it; flex centres it). A border, not a
        // fill, so forced colours keep it; only shown ones get one, since forced colours paint transparent borders.
        'after:absolute after:end-0 after:h-4 after:rounded-s-xs',
        current
          ? 'font-semibold text-text after:border-e-3 after:border-ui'
          : 'text-text-1 hover:after:border-e-3 hover:after:border-nav-mark',
        rail
          ? 'w-10 justify-center'
          : cx('w-full pe-2.5', icon === undefined ? 'ps-9.5' : 'ps-2.5'),
        className,
      )}
      {...props}
    >
      {icon !== undefined && (
        <span
          className={cx(
            'relative flex size-4 shrink-0 items-center justify-center',
            !current && 'text-text-2',
          )}
        >
          {icon}
          {rail && count && (
            <span
              aria-hidden="true"
              className="absolute -end-1 -top-1 size-2 rounded-full bg-info"
            />
          )}
        </span>
      )}
      <span className={rail ? 'sr-only' : 'truncate'}>{label}</span>
      {count && <NavCount count={count} rail={rail} />}
    </a>
  )
}
