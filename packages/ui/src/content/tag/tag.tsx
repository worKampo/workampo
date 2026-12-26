import type { Ref } from 'react'
import { cx } from '../../_shared/cx'
import { ContentIcons } from '../content-icons'

// docs/design/components.md, "Tag": a value of a field, with a button that takes it out. `invalid` is said to a screen
// reader too, with the app's word for it.
export function Tag({
  children,
  invalid,
  remove,
}: {
  children: string
  invalid?: string | false | undefined
  remove?: { label: string; onRemove: () => void; ref?: Ref<HTMLButtonElement> }
}) {
  return (
    <span
      className={cx(
        'inline-flex min-h-6 max-w-full items-center gap-1 rounded-full ps-2 text-xs',
        remove ? 'pe-1' : 'pe-2',
        invalid ? 'bg-neg-bg text-neg' : 'bg-muted text-text',
      )}
    >
      <bdi className="min-w-0 wrap-anywhere">{children}</bdi>
      {invalid && <span className="sr-only">{invalid}</span>}
      {remove && (
        <button
          ref={remove.ref}
          type="button"
          aria-label={remove.label}
          onClick={remove.onRemove}
          className="inline-flex size-5 shrink-0 items-center justify-center rounded-full hover:bg-text/10 focus-visible:outline-2 focus-visible:outline-ui pointer-coarse:size-8"
        >
          {ContentIcons.remove}
        </button>
      )}
    </span>
  )
}
