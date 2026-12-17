import { type ComponentProps, type ReactNode, useContext } from 'react'
import { cx } from '../../../_shared/cx'
import { PlaceContext } from '../place-context'

// A row of «Recientes»: the page's icon and its name. Never current (the list leaves out the page you are on),
// so it has no mark: only the hover background. Routers wrap it like NavItem.
export function RecentItem({
  icon,
  label,
  href,
  className,
  onClick,
  ...props
}: Omit<ComponentProps<'a'>, 'children'> & { icon: ReactNode; label: string }) {
  const { menu, onNavigate } = useContext(PlaceContext)

  return (
    <a
      href={href}
      onClick={(event) => {
        onClick?.(event)
        onNavigate?.()
      }}
      className={cx(
        'flex w-full items-center gap-3 rounded-lg px-2.5 text-body text-text-1 hover:bg-nav-hover hover:text-text',
        menu ? 'h-11' : 'h-8 max-lg:h-11',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui',
        className,
      )}
      {...props}
    >
      <span className="flex size-4 shrink-0 items-center justify-center text-text-2">{icon}</span>
      <span className="truncate">{label}</span>
    </a>
  )
}
