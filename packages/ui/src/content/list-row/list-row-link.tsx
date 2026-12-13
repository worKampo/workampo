import { type ComponentProps, type ReactNode, useId } from 'react'
import { cx } from '../../_shared/cx'
import { ContentIcons } from '../content-icons'

// A whole row that opens a record; routers wrap it (TanStack Router: createLink(ListRowLink)).
// The secondary line stays out of the link name but describes it: a description may point at hidden text.
export function ListRowLink({
  leading,
  title,
  subtitle,
  className,
  ...props
}: Omit<ComponentProps<'a'>, 'title' | 'children'> & {
  leading?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
}) {
  const id = useId()

  return (
    <a
      aria-describedby={subtitle ? `${id}-subtitle` : undefined}
      className={cx(
        'flex min-h-14 items-center gap-3 p-3 text-body hover:bg-surface-hover',
        // Inset: the card list clips its rows to its rounded corners.
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ui',
        className,
      )}
      {...props}
    >
      {leading}
      <span className="flex min-w-0 grow flex-col">
        <span className="font-medium wrap-break-word text-text">{title}</span>
        {subtitle && (
          <span
            id={`${id}-subtitle`}
            aria-hidden="true"
            className="text-xs wrap-break-word text-text-2"
          >
            {subtitle}
          </span>
        )}
      </span>
      {ContentIcons.chevron}
    </a>
  )
}
