import { cx } from '../../_shared/cx'
import { Wordmark } from '../_shared/wordmark'

// The product's name with «BO» beside it, in amber, so nobody takes the backoffice for the app. What is read is
// `label`: the two letters say little.
export function BackofficeName({ label, large = false }: { label: string; large?: boolean }) {
  return (
    <span
      className={cx(
        'inline-flex min-w-0 items-center text-text-1',
        large ? 'gap-2.5 text-2xl' : 'gap-2 text-base leading-5',
      )}
    >
      <Wordmark />
      <span
        aria-hidden="true"
        className={cx(
          'shrink-0 rounded-full bg-warn-bg font-semibold text-warn-text',
          large ? 'px-2 text-body' : 'px-1.5 text-pill',
        )}
      >
        BO
      </span>
      <span className="sr-only"> {label}</span>
    </span>
  )
}
