import { type ReactNode, useEffect, useState } from 'react'
import { cx } from '../../_shared/cx'

const SHOW_AFTER_MS = 300

// docs/design/components.md, "Skeleton": the place of content that is coming. The region says it is busy; its blocks
// show after about 300 ms, so a fast answer never flashes them; `delayed={false}` when whoever shows it already waited.
// Grey, and the shimmer stops with reduced motion.
export function Skeleton({
  label,
  delayed = true,
  className,
  children,
}: {
  label: string
  delayed?: boolean
  className?: string
  children: ReactNode
}) {
  const [shown, setShown] = useState(!delayed)
  useEffect(() => {
    if (!delayed) return
    const timer = setTimeout(() => setShown(true), SHOW_AFTER_MS)
    return () => clearTimeout(timer)
  }, [delayed])

  return (
    <div aria-busy="true" aria-label={label} role="status" className={className}>
      {shown && children}
    </div>
  )
}

// One block shaped like what it stands for: a line, a bar, or a circle for an avatar.
export function SkeletonBlock({
  circle = false,
  className,
}: {
  circle?: boolean
  className?: string
}) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cx('skeleton-shimmer', circle ? 'rounded-full' : 'rounded', className)}
    />
  )
}

const LIST_ROWS = [0, 1, 2, 3, 4, 5, 6, 7]
// A tree's levels, as its first rows usually go.
const TREE_INDENTS = ['', 'ps-6', 'ps-12', 'ps-12', 'ps-6', 'ps-12', 'ps-6', 'ps-6']
// 8 rows in a table, 5 cards on touch.
const TOUCH_ROWS = 5

// The shape of a list page while it arrives: the toolbar and, under it, the frame with its rows: a table's, with its
// head and columns, or a tree's, one inside another.
export function SkeletonList({
  label,
  delayed,
  shape = 'table',
}: {
  label: string
  delayed?: boolean
  shape?: 'table' | 'tree'
}) {
  return (
    <Skeleton
      label={label}
      {...(delayed !== undefined && { delayed })}
      className="flex flex-col gap-2"
    >
      <SkeletonBlock className="h-9 w-full max-w-80 pointer-coarse:h-11" />
      <div className="overflow-clip rounded-lg border border-border bg-surface">
        {shape === 'table' && (
          <div className="h-10 border-b border-border bg-table-head max-lg:hidden" />
        )}
        {LIST_ROWS.map((row) => (
          <div
            key={row}
            className={cx(
              'border-border px-4 not-first:border-t',
              shape === 'tree' && TREE_INDENTS[row],
              row >= TOUCH_ROWS && 'max-lg:hidden',
            )}
          >
            <div className="flex h-13 items-center gap-3">
              <SkeletonBlock circle={shape === 'table'} className="size-8 shrink-0" />
              <div className="flex min-w-0 grow flex-col gap-2">
                <SkeletonBlock className="h-3 w-36 max-w-full" />
                <SkeletonBlock className="h-2.5 w-48 max-w-full" />
              </div>
              {shape === 'table' && (
                <>
                  <SkeletonBlock className="h-3 w-40 shrink-0 max-lg:hidden" />
                  <SkeletonBlock circle className="ms-24 h-5 w-16 shrink-0 max-sm:hidden" />
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </Skeleton>
  )
}

// The shape of a page of which nothing is known yet, not even its title: the title's line and a card.
export function SkeletonPage({ label, delayed }: { label: string; delayed?: boolean }) {
  return (
    <Skeleton
      label={label}
      {...(delayed !== undefined && { delayed })}
      className="flex flex-col gap-6"
    >
      <SkeletonBlock className="h-7 w-64 max-w-full" />
      <SkeletonBlock className="h-32 w-full" />
    </Skeleton>
  )
}
