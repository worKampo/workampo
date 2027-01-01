import { type ReactNode, useId } from 'react'
import { cx } from '../../_shared/cx'
import { FormsIcons } from '../forms-icons'

type ControlProps = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }

// The label, the address an input makes, a fixed hint, the status (error, warning, success or help) and the ids
// that tie them to the control. `address` is the full address under a slug field, with the slug in bold
// (docs/design/components.md, "Address field"). `group` is for a control that names itself, such as a
// radiogroup: the label is text, not a `label` that would point at nothing.
export function Field({
  label,
  count,
  address,
  hint,
  help,
  success,
  error,
  warning,
  group,
  beside,
  children,
}: {
  label: ReactNode
  // At the end of the label's line: how much of the limit is written («12 / 40»).
  count?: string
  address?: { before: string; slug: string; after: string }
  hint?: ReactNode
  help?: ReactNode
  success?: ReactNode
  error?: ReactNode
  // What is there is right and something about it needs a look, such as someone else's change.
  warning?: ReactNode
  group?: boolean
  // At the right of the control, which takes the rest of the width: an icon about what is chosen.
  beside?: ReactNode
  children: (control: ControlProps) => ReactNode
}) {
  const id = useId()
  // || and not ??: a false or empty error or success means none, so the help still shows.
  const message = error || warning || success || help
  const messageId = `${id}-message`
  const hintId = `${id}-hint`
  const addressId = `${id}-address`
  const countId = `${id}-count`
  const describedBy = [message && messageId, hint && hintId, address && addressId, count && countId]
    .filter(Boolean)
    .join(' ')
  const warned = !error && Boolean(warning)
  const positive = !(error || warning) && Boolean(success)
  const alone = children({
    id,
    ...(error ? { 'aria-invalid': true } : {}),
    ...(describedBy ? { 'aria-describedby': describedBy } : {}),
  })
  const control = beside ? (
    <div className="flex items-center gap-1">
      <div className="min-w-0 grow">{alone}</div>
      {beside}
    </div>
  ) : (
    alone
  )

  const name = (
    <label htmlFor={id} className="text-xs leading-4 font-medium text-text-1">
      {label}
    </label>
  )
  const named = count ? (
    <div className="flex justify-between gap-2">
      {name}
      <span id={countId} dir="ltr" className="shrink-0 text-xs leading-4 text-text-2 tabular-nums">
        {count}
      </span>
    </div>
  ) : (
    name
  )

  return (
    <div className="flex flex-col gap-1.5">
      {group ? (
        <span aria-hidden="true" className="text-xs leading-4 font-medium text-text-1">
          {label}
        </span>
      ) : (
        named
      )}
      {group ? (
        // The group is as wide as its options, not as the column.
        <div className="flex">{control}</div>
      ) : (
        control
      )}
      {address && (
        <p
          id={addressId}
          dir="ltr"
          className="text-xs leading-4 text-text-2 [overflow-wrap:anywhere]"
        >
          {address.before}
          <strong className="font-bold text-text">{address.slug}</strong>
          {address.after}
        </p>
      )}
      {hint && (
        <p id={hintId} className="text-xs leading-4 text-text-2">
          {hint}
        </p>
      )}
      {/* Always rendered: a live region added together with its text is often not announced. */}
      <p
        id={messageId}
        aria-live="polite"
        className={cx(
          'text-xs leading-4',
          Boolean(error) && 'flex items-start gap-1 text-neg',
          warned && 'flex items-start gap-1.5 text-warn-text',
          positive && 'flex items-start gap-1 text-pos',
          !(error || warned || positive) && 'text-text-2',
          // Empty, it must not add the column gap under the control.
          !message && '-mt-1.5',
        )}
      >
        {/* The state is never told by colour alone (WCAG 1.4.1). */}
        {Boolean(error) && FormsIcons.error}
        {warned && FormsIcons.warning}
        {positive && FormsIcons.positive}
        {message}
      </p>
    </div>
  )
}
