import { type ComponentProps, type ReactNode, useContext } from 'react'
import { cx } from '../../../../_shared/cx'
import { Tooltip } from '../../../../overlays/tooltip/tooltip'
import { PlaceContext } from '../../app-shell.place-context'
import { AppShellIcons } from '../../app-shell-icons'
import { useIsCut } from './use-is-cut'

// The company at the top: the button that opens the company switcher. Its name is cut with an ellipsis, «⌄» marks
// that it opens something (the rail has the avatar alone) and its tooltip («name · role») shows while it is shut.
// Without a `tooltip` the name shows only when cut. The rail has none: it unfolds with the names; nor has the
// side menu, where a tooltip would take the Esc that closes it.
export function CompanyLink({
  avatar,
  name,
  tooltip,
  className,
  ...props
}: Omit<ComponentProps<'button'>, 'children' | 'name'> & {
  avatar: ReactNode
  name: string
  tooltip?: ReactNode
}) {
  const { rail, menu } = useContext(PlaceContext)
  const [cut, nameRef] = useIsCut()
  const open = props['aria-expanded'] === true || props['aria-expanded'] === 'true'

  const button = (
    <button
      type="button"
      className={cx(
        'group flex h-11 min-w-0 items-center gap-3 rounded-lg text-start text-text hover:bg-nav-hover',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui',
        rail ? 'w-12 justify-center' : 'w-full px-2',
        className,
      )}
      {...props}
    >
      {avatar}
      <span className={rail ? 'sr-only' : 'flex min-w-0 grow flex-col'}>
        <span ref={nameRef} dir="auto" className="truncate text-body leading-4 font-semibold">
          {name}
        </span>
      </span>
      {!rail && (
        <span
          data-slot="chevron"
          aria-hidden="true"
          className={cx(
            'flex shrink-0 motion-safe:transition-transform motion-safe:duration-(--motion-section)',
            menu && 'group-aria-expanded:rotate-180',
          )}
        >
          {AppShellIcons.chevron}
        </span>
      )}
    </button>
  )

  return (
    <Tooltip
      content={tooltip ?? name}
      side="bottom"
      disabled={rail || menu || open || (!tooltip && !cut)}
    >
      {button}
    </Tooltip>
  )
}
