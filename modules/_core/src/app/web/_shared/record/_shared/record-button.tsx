import { createLink } from '@tanstack/react-router'
import { buttonClassName } from '@workampo/ui/actions'
import type { ComponentProps } from 'react'
import { RecordIcons } from './record-icons'

// A small button of a record that goes to another page. A long name in it is cut, not the record widened; `onwards`
// draws the arrow of «Ver todo».
function Anchor({
  onwards = false,
  children,
  ...props
}: ComponentProps<'a'> & { onwards?: boolean }) {
  return (
    <a
      {...props}
      className={`${buttonClassName({ variant: 'secondary', size: 'small' })} max-w-full self-start`}
    >
      <span className="truncate">{children}</span>
      {onwards && RecordIcons.onwards}
    </a>
  )
}

export const RecordButton = createLink(Anchor)
