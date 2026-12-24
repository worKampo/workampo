import { createLink } from '@tanstack/react-router'
import { buttonClassName } from '@workampo/ui/actions'
import { Tooltip } from '@workampo/ui/overlays'
import type { ComponentProps } from 'react'
import { RecordIcons } from './record-icons'

// An icon beside a datum of a record, to the history of that datum: its text is in the tooltip and for who hears it.
// It is taller than the line it is in, which keeps its height.
function Anchor({
  label,
  href,
  ...props
}: Omit<ComponentProps<'a'>, 'aria-label'> & { label: string }) {
  return (
    <Tooltip content={label} hideOnTouch>
      <a
        {...props}
        href={href}
        aria-label={label}
        className={`${buttonClassName({ variant: 'quiet', size: 'icon' })} -my-1.5 shrink-0 text-text-1b pointer-coarse:-my-3`}
      >
        {RecordIcons.history}
      </a>
    </Tooltip>
  )
}

export const RecordHistoryLink = createLink(Anchor)
