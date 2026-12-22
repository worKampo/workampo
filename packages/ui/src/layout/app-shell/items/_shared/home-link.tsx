import { type ComponentProps, type ReactNode, useContext } from 'react'
import { cx } from '../../../../_shared/cx'
import { PlaceContext } from '../../app-shell.place-context'

// «Inicio», at the start of the top row: a pill in the active colour on its own page. Icon only on the rail
// (the label stays for assistive technology). Routers wrap it (createLink(HomeLink)).
export function HomeLink({
  icon,
  label,
  current = false,
  href,
  className,
  onClick,
  ...props
}: Omit<ComponentProps<'a'>, 'children'> & { icon: ReactNode; label: string; current?: boolean }) {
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
        'flex shrink-0 items-center gap-2 rounded-lg text-body',
        menu ? 'h-11' : 'h-9 max-lg:h-11',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui',
        current
          ? 'bg-nav-active font-semibold text-text'
          : 'text-text-1 hover:bg-nav-hover hover:text-text',
        rail ? 'w-10 justify-center' : 'px-2.5',
        className,
      )}
      {...props}
    >
      <span
        className={cx(
          'flex size-4 shrink-0 items-center justify-center',
          !current && 'text-text-2',
        )}
      >
        {icon}
      </span>
      <span className={rail ? 'sr-only' : 'truncate'}>{label}</span>
    </a>
  )
}
