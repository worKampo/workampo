import { useContext } from 'react'
import { cx } from '../../../_shared/cx'
import { MenuScope } from '../../../overlays/overlays'
import { MenuHostContext, PlaceContext } from '../app-shell.place-context'
import type { Slots } from '../app-shell.types'

// The row under the company: «Inicio» at the start and the tools at the end, in order notifications, ⓘ, search.
// The rail stacks the same icons in a column. The slots are the features' own; the shell only lays them out and
// draws nothing while all are empty. It runs to the panel's edges, where «Inicio» draws its mark, past the tools, and
// leaves no gap beside «Inicio», which answers up to the first tool. The menus of this row hang downwards, the foot's go upwards.
export function TopRow({
  home,
  notifications,
  tools,
  search,
}: Pick<Slots, 'home' | 'notifications' | 'tools' | 'search'>) {
  const { rail } = useContext(PlaceContext)
  const host = useContext(MenuHostContext)
  if (!(home || notifications || tools || search)) return null

  // One tree in both modes, so a focused search is not remounted when the rail unfolds on keyboard focus.
  return (
    <MenuScope {...host} side="bottom">
      <div
        className={cx(
          'relative flex shrink-0 self-stretch',
          rail ? '-mx-2 flex-col items-center gap-1 px-2' : '-mx-3 items-center px-3',
        )}
      >
        {home}
        <div
          className={cx(
            'flex shrink-0 gap-1',
            rail ? 'flex-col items-center' : 'ms-auto items-center',
          )}
        >
          {notifications}
          {tools}
          {search}
        </div>
      </div>
    </MenuScope>
  )
}
