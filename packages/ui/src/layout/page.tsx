import type { ReactNode } from 'react'
import { cx } from '../_shared/cx'
import { TitleRow } from './title/title-row'

const ALIGNS = { stretch: '', start: 'items-start' }

// A page inside the app shell: its h1 and its content stacked. The title may hold a name in any script.
export function Page({
  title,
  align = 'stretch',
  children,
}: {
  title: ReactNode
  align?: keyof typeof ALIGNS
  children: ReactNode
}) {
  return (
    <div className={cx('flex flex-col gap-6', ALIGNS[align])}>
      <TitleRow hasTitle={Boolean(title)}>
        <h1 dir="auto" className="min-w-0 text-xl font-semibold wrap-anywhere text-text">
          {title}
        </h1>
      </TitleRow>
      {children}
    </div>
  )
}
