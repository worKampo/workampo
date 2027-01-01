import type { ReactNode } from 'react'
import { cx } from '../../../_shared/cx'
import { FormsIcons } from '../../forms-icons'

// docs/design/components.md, "Control that saves itself": under a control with no `Field` of its own, what it has to say
// of the value it shows now, such as that someone else changed it. Keep it there with nothing in it: a live region
// added together with its text is often not announced.
export function ChangeNotice({ id, children }: { id?: string; children?: ReactNode }) {
  return (
    <p
      id={id}
      aria-live="polite"
      className={cx(
        'text-xs leading-4',
        Boolean(children) && 'mt-1.5 flex items-start gap-1.5 text-warn-text',
      )}
    >
      {/* The state is never told by colour alone (WCAG 1.4.1). */}
      {Boolean(children) && FormsIcons.warning}
      {children}
    </p>
  )
}
