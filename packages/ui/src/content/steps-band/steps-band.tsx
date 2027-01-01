import { type ReactNode, type Ref, useId } from 'react'
import { cx } from '../../_shared/cx'
import { DeferredTooltip } from '../../overlays/deferred-tooltip/deferred-tooltip'
import { ContentIcons } from '../content-icons'
import type { StepState } from './steps-band.card'

const SEGMENTS: Record<StepState, string> = { done: 'bg-pos', next: 'bg-info', later: 'bg-sk2' }

// docs/design/components.md, "Steps band": a soft blue band with one StepCard per step. Its title folds and unfolds it,
// and the progress, one segment per step, stays at the other end of that line.
export function StepsBand({
  heading,
  progress,
  steps,
  open,
  onOpenChange,
  titleRef,
  children,
}: {
  heading: string
  progress: string
  steps: readonly StepState[]
  open: boolean
  onOpenChange: (open: boolean) => void
  titleRef?: Ref<HTMLButtonElement>
  children: ReactNode
}) {
  const panel = useId()

  return (
    <section
      aria-label={heading}
      className="rounded-xl border border-info-border bg-info-bg p-3 sm:p-4"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="flex min-w-0">
          <button
            ref={titleRef}
            type="button"
            aria-expanded={open}
            aria-controls={panel}
            className="relative inline-flex min-w-0 items-center gap-1.5 rounded-md py-1 text-start text-body font-semibold text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui pointer-coarse:after:absolute pointer-coarse:after:-inset-2"
            onClick={() => onOpenChange(!open)}
          >
            {heading}
            <span
              className={cx(
                'flex shrink-0 text-text-2 motion-safe:transition-transform motion-safe:duration-(--motion-section)',
                open && 'rotate-180',
              )}
            >
              {ContentIcons.fold}
            </span>
          </button>
        </h2>
        <DeferredTooltip content={progress}>
          <div
            role="img"
            aria-label={progress}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: the tooltip opens on focus, and only there is its text seen.
            tabIndex={0}
            className="flex w-24 shrink-0 gap-1 rounded-sm py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui sm:w-40"
          >
            {steps.map((state, index) => (
              <span
                key={index}
                data-state={state}
                className={cx('h-1.5 flex-1 rounded-full', SEGMENTS[state])}
              />
            ))}
          </div>
        </DeferredTooltip>
      </div>
      <div id={panel} inert={!open} data-open={open ? '' : undefined} className="nav-section-fold">
        <div className="min-h-0 overflow-hidden">
          <ol className="grid gap-4 pt-3 sm:grid-cols-2 lg:grid-cols-3">{children}</ol>
        </div>
      </div>
    </section>
  )
}
