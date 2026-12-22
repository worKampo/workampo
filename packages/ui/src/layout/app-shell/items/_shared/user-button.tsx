import { type ComponentProps, type ReactNode, useContext } from 'react'
import { cx } from '../../../../_shared/cx'
import { Tooltip } from '../../../../overlays/tooltip/tooltip'
import { PlaceContext } from '../../app-shell.place-context'
import { AppShellIcons } from '../../app-shell-icons'
import { useIsCut } from './use-is-cut'

// The account button of the sidebar foot (avatar, name and email); the rail keeps the avatar.
// With no name the email takes its place, without a second line. The tooltip follows CompanyLink's rule.
export function UserButton({
  avatar,
  name,
  email,
  className,
  ...props
}: Omit<ComponentProps<'button'>, 'children' | 'name'> & {
  avatar: ReactNode
  name: string | undefined
  email: string
}) {
  const { rail } = useContext(PlaceContext)
  const [cut, nameRef] = useIsCut()

  const button = (
    <button
      type="button"
      className={cx(
        'flex items-center gap-2.5 rounded-lg text-start text-text-1 hover:bg-nav-hover',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui',
        'aria-busy:cursor-progress aria-busy:opacity-60',
        rail ? 'size-11 shrink-0 justify-center' : 'w-full px-2 py-1.5',
        className,
      )}
      {...props}
    >
      {avatar}
      <span className={rail ? 'sr-only' : 'flex min-w-0 grow flex-col'}>
        <span ref={nameRef} dir="auto" className="truncate text-body font-medium text-text">
          {name ?? email}
        </span>
        {name && (
          <span dir="auto" className="truncate text-xs text-text-2">
            {email}
          </span>
        )}
      </span>
      {!rail && AppShellIcons.chevronUp}
    </button>
  )

  return (
    <Tooltip content={name ?? email} side="top" disabled={rail || !cut}>
      {button}
    </Tooltip>
  )
}
