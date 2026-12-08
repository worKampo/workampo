import { type ComponentProps, type ReactNode, useContext } from 'react'
import { cx } from '../../../_shared/cx'
import { Tooltip } from '../../../overlays/tooltip'
import { PlaceContext } from '../place-context'
import { useIsCut } from './use-is-cut'

// The company button at the top; its name is cut with an ellipsis and read whole in a tooltip.
// The rail has none: it unfolds with the names.
export function CompanyLink({
  avatar,
  name,
  meta,
  href,
  className,
  onClick,
  ...props
}: Omit<ComponentProps<'a'>, 'children'> & { avatar: ReactNode; name: string; meta?: string }) {
  const { rail, onNavigate } = useContext(PlaceContext)
  const [cut, nameRef] = useIsCut()

  const link = (
    <a
      href={href}
      onClick={(event) => {
        onClick?.(event)
        onNavigate?.()
      }}
      className={cx(
        'flex h-11 min-w-0 items-center gap-3 rounded-lg text-text hover:bg-nav-hover',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui',
        rail ? 'w-12 justify-center' : 'w-full px-2',
        className,
      )}
      {...props}
    >
      {avatar}
      <span className={rail ? 'sr-only' : 'flex min-w-0 flex-col'}>
        <span ref={nameRef} dir="auto" className="truncate text-body leading-4 font-semibold">
          {name}
        </span>
        {meta && (
          <span dir="auto" className="truncate text-xs text-text-2">
            {meta}
          </span>
        )}
      </span>
    </a>
  )

  return (
    <Tooltip content={name} side="bottom" disabled={rail || !cut}>
      {link}
    </Tooltip>
  )
}
