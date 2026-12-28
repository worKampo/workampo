import { type ReactNode, useContext } from 'react'
import { cx } from '../../../../_shared/cx'
import { Tooltip } from '../../../../overlays/tooltip/tooltip'
import { PlaceContext } from '../../app-shell.place-context'
import { CompanyLabel } from './company-label'

// The company at the top when there is no other to change to: its name where the button of `CompanyLink` has it, with
// the same tooltip, but only a text, which opens nothing and takes no focus.
export function CompanyName({
  avatar,
  name,
  tooltip,
}: {
  avatar: ReactNode
  name: string
  tooltip?: ReactNode
}) {
  const { rail, menu } = useContext(PlaceContext)

  return (
    <Tooltip content={tooltip ?? name} side="bottom" disabled={Boolean(rail || menu)}>
      <div
        className={cx(
          'flex h-11 min-w-0 items-center gap-3 text-text',
          rail ? 'w-12 justify-center' : 'w-full px-2',
        )}
      >
        <CompanyLabel avatar={avatar} name={name} />
      </div>
    </Tooltip>
  )
}
