import { Skeleton, SkeletonBlock } from '@workampo/ui/feedback'

// While one line of text loads.
export function LineSkeleton({ label }: { label: string }) {
  return (
    <Skeleton label={label}>
      <SkeletonBlock className="h-4 w-32" />
    </Skeleton>
  )
}
