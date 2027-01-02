import { type ReactNode, useContext } from 'react'
import { cx } from '../../../_shared/cx'
import { PlaceContext } from '../app-shell.place-context'
import { NavSection, type SectionOption } from '../sections/_shared/nav-section/nav-section'

// «Recientes», above the account in the foot: the last pages the person opened. It has the form and the fold of
// a section of the menu (`NavSection`): a row with its icon, its name and the arrow, and the pages indented below,
// without icon. Open unless the person closed it (`open` is what they decided). With no page, and on the rail,
// nothing is drawn (the shell shows only what exists).
export function RecentSection({
  label,
  icon,
  options,
  open,
  onOpenChange,
}: {
  label: string
  icon: ReactNode
  options: SectionOption[]
  open?: boolean | undefined
  onOpenChange?: (open: boolean) => void
}) {
  const { rail, menu } = useContext(PlaceContext)
  if (rail || options.length === 0) return null

  return (
    <div className={cx('flex w-full flex-col', menu ? 'pb-1' : 'pb-2')}>
      <NavSection
        id="recent"
        icon={icon}
        label={label}
        options={options}
        open={open ?? true}
        {...(onOpenChange && { onOpenChange })}
      />
    </div>
  )
}
