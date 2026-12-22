import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../../../../_shared/cx'
import { Tooltip } from '../../../../overlays/tooltip/tooltip'
import { AppShellIcons } from '../../app-shell-icons'
import { useIsCut } from './use-is-cut'

// The account button at the end of a card screen's top bar (outside any shell): avatar, name, email and a chevron
// down, 44 px high with an 8 px radius (the person, 2026-12-07: "8 px, como el prototype"); with no name the email takes its place. On a phone only the avatar stays,
// round and 44 px, and the text is then only its accessible name. Its menu opens downwards. When the name or the email is
// cut, the tooltip shows both whole.
export function AccountBarButton({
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
  const [nameCut, nameRef] = useIsCut()
  const [emailCut, emailRef] = useIsCut()

  const button = (
    <button
      type="button"
      className={cx(
        'flex h-11 shrink-0 items-center gap-2 rounded-xl ps-1.5 pe-2 text-start text-text-1 hover:bg-nav-hover',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui',
        'aria-busy:cursor-progress aria-busy:opacity-60 aria-expanded:bg-nav-hover',
        'max-sm:w-11 max-sm:justify-center max-sm:rounded-full max-sm:p-0',
        className,
      )}
      {...props}
    >
      {avatar}
      <span className="flex max-w-50 min-w-0 flex-col max-sm:sr-only">
        <span
          ref={nameRef}
          dir="auto"
          className="truncate text-body leading-4 font-semibold text-text"
        >
          {name ?? email}
        </span>
        {name && (
          <span ref={emailRef} dir="auto" className="truncate text-xs leading-4 text-text-2">
            {email}
          </span>
        )}
      </span>
      {AppShellIcons.chevronDown}
    </button>
  )

  return (
    <Tooltip
      content={
        name ? (
          <>
            <span className="block">{name}</span>
            <span className="block">{email}</span>
          </>
        ) : (
          email
        )
      }
      side="bottom"
      disabled={!(nameCut || emailCut)}
    >
      {button}
    </Tooltip>
  )
}
