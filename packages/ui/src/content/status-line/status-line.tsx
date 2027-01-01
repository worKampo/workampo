import { cx } from '../../_shared/cx'
import { ContentIcons } from '../content-icons'

const DOTS = { info: 'bg-info', positive: 'bg-pos' }

// docs/design/components.md, "Status line": how things are, in a line with a dot, under the greeting of a home. With
// `onPress` it is a button with an arrow, which leads to what it says.
export function StatusLine({
  tone,
  onPress,
  children,
}: {
  tone: keyof typeof DOTS
  onPress?: () => void
  children: string
}) {
  const line = (
    <>
      <span aria-hidden="true" className={cx('size-2 shrink-0 rounded-full', DOTS[tone])} />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </>
  )
  if (!onPress) return <p className="flex items-center gap-2 text-body text-text-1">{line}</p>

  return (
    <button
      type="button"
      className="relative inline-flex max-w-full items-center gap-2 rounded-md text-start text-body text-text hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui pointer-coarse:after:absolute pointer-coarse:after:-inset-3"
      onClick={onPress}
    >
      {line}
      <span className="flex shrink-0 text-text-2 rtl:-scale-x-100">{ContentIcons.arrow}</span>
    </button>
  )
}
