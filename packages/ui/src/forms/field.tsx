import { type ReactNode, useId } from 'react'
import { cx } from '../_shared/cx'

type ControlProps = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }

// The label, the address an input makes, a fixed hint, the status (error, success or help) and the ids
// that tie them to the control. `address` is the full address under a slug field, with the slug in bold
// (docs/design/components.md, "Address field"). `group` is for a control that names itself, such as a
// radiogroup: the label is text, not a `label` that would point at nothing.
export function Field({
  label,
  address,
  hint,
  help,
  success,
  error,
  group,
  children,
}: {
  label: ReactNode
  address?: { before: string; slug: string; after: string }
  hint?: ReactNode
  help?: ReactNode
  success?: ReactNode
  error?: ReactNode
  group?: boolean
  children: (control: ControlProps) => ReactNode
}) {
  const id = useId()
  // || and not ??: a false or empty error or success means none, so the help still shows.
  const message = error || success || help
  const messageId = `${id}-message`
  const hintId = `${id}-hint`
  const addressId = `${id}-address`
  const describedBy = [message && messageId, hint && hintId, address && addressId]
    .filter(Boolean)
    .join(' ')
  const positive = !error && Boolean(success)
  const control = children({
    id,
    ...(error ? { 'aria-invalid': true } : {}),
    ...(describedBy ? { 'aria-describedby': describedBy } : {}),
  })

  return (
    <div className="flex flex-col gap-1.5">
      {group ? (
        <span aria-hidden="true" className="text-xs leading-4 font-medium text-text-1">
          {label}
        </span>
      ) : (
        <label htmlFor={id} className="text-xs leading-4 font-medium text-text-1">
          {label}
        </label>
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
          Boolean(error) && 'flex items-center gap-1 text-neg',
          positive && 'flex items-center gap-1 text-pos',
          !(error || positive) && 'text-text-2',
          // Empty, it must not add the column gap under the control.
          !message && '-mt-1.5',
        )}
      >
        {/* The state is never told by colour alone (WCAG 1.4.1). */}
        {Boolean(error) && (
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="size-3.5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          >
            <circle cx="8" cy="8" r="6" />
            <path d="M8 5v3.5M8 11h.01" />
          </svg>
        )}
        {positive && (
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="size-3.5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m3.5 8.5 3 3 6-7" />
          </svg>
        )}
        {message}
      </p>
    </div>
  )
}
