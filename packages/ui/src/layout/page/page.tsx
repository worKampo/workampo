import type { ReactNode } from 'react'
import { cx } from '../../_shared/cx'
import { TitleRow } from '../_shared/title-row'

const ALIGNS = { stretch: '', start: 'items-start' }

// A page inside the app shell: its head (docs/design/patterns.md, "Page head") and its content stacked. The head is a
// row of 16 px: the title (an h1 that may hold a name in any script) with the meta line under it at the start, the
// actions at the end aligned to the title's first line. When they do not fit, the actions wrap onto their own row;
// `actionsStay` keeps them in the row (a lone primary action that never goes under the title). A home has lines of
// its own: `over` the title, small (the date), and `under` it, one below the other (the person's role, how things are).
export function Page({
  title,
  over,
  under,
  meta,
  actions,
  actionsStay = false,
  align = 'stretch',
  children,
}: {
  title: ReactNode
  over?: ReactNode
  under?: ReactNode
  meta?: ReactNode
  actions?: ReactNode
  actionsStay?: boolean
  align?: keyof typeof ALIGNS
  children: ReactNode
}) {
  const heading = (
    <TitleRow hasTitle={Boolean(title)}>
      <h1
        dir="auto"
        className="min-w-0 text-title font-semibold wrap-anywhere text-text pointer-coarse:text-title-touch"
      >
        {title}
      </h1>
    </TitleRow>
  )

  return (
    <div className={cx('flex grow flex-col gap-6', ALIGNS[align])}>
      {actions || meta || over || under ? (
        <div
          data-slot="page-head"
          className={cx(
            'flex items-start justify-between gap-4',
            // On touch the actions go under the title, unless they must stay in its row.
            actionsStay ? 'flex-nowrap' : 'flex-wrap pointer-coarse:flex-col',
            align === 'start' ? 'self-stretch' : '',
          )}
        >
          <div className="min-w-0">
            {over && <div className="mb-1 text-xs/4 text-text-3">{over}</div>}
            {heading}
            {meta && (
              // One line cut with an ellipsis; on touch it may take two.
              <div
                dir="auto"
                className="mt-1 min-w-0 truncate text-xs/4 text-text-2 pointer-coarse:line-clamp-2 pointer-coarse:whitespace-normal"
              >
                {meta}
              </div>
            )}
            {under && <div className="mt-1.5 flex flex-col items-start gap-3">{under}</div>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      ) : (
        heading
      )}
      {children}
    </div>
  )
}
