import { type ReactNode, useEffect, useState } from 'react'
import { cx } from '../_shared/cx'

const SHOW_AFTER_MS = 300

// docs/design/components.md, "Skeleton": the place of content that is coming. The region says it is busy; its blocks
// show after about 300 ms, so a fast answer never flashes them. Grey, and the pulse stops with reduced motion.
export function Skeleton({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), SHOW_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])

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
      className={cx(
        'bg-sk1 motion-safe:animate-pulse',
        circle ? 'rounded-full' : 'rounded',
        className,
      )}
    />
  )
}

const LIST_ROWS = [0, 1, 2, 3, 4, 5, 6, 7]

// The shape of a list page while it arrives: the toolbar and, under it, rows of an icon, a name and a second column.
export function SkeletonList({ label }: { label: string }) {
  return (
    <Skeleton label={label} className="flex flex-col gap-4">
      <SkeletonBlock className="h-9 w-full max-w-sm" />
      <div className="flex flex-col gap-1">
        {LIST_ROWS.map((row) => (
          <div key={row} className="flex h-11 items-center gap-3 px-2">
            <SkeletonBlock circle className="size-6 shrink-0" />
            <SkeletonBlock className="h-3 w-48 max-w-1/2" />
            <SkeletonBlock className="ms-auto hidden h-3 w-32 sm:block" />
          </div>
        ))}
      </div>
    </Skeleton>
  )
}
