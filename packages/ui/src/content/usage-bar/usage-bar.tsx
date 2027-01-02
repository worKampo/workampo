import { cx } from '../../_shared/cx'

const FILLS = { ok: 'bg-ui', near: 'bg-warn-dot', full: 'bg-neg' }

// docs/design/components.md, "Progress and usage bar": the compact bar, 6 high. It is only the drawing of a text beside
// it that says the same («8 de 10»), so assistive tech skips it.
export function UsageBar({
  used,
  max,
  level,
}: {
  used: number
  max: number
  level: keyof typeof FILLS
}) {
  const share = max > 0 ? Math.min(used / max, 1) : 1

  return (
    <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div
        className={cx('h-full rounded-full', FILLS[level])}
        style={{ width: `${share * 100}%` }}
      />
    </div>
  )
}
