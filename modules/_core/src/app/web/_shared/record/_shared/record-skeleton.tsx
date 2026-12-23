import { Skeleton, SkeletonBlock } from '@workampo/ui/feedback'

// A record that is loading, before anything of it is known.
export function RecordSkeleton({ label }: { label: string }) {
  return (
    <Skeleton label={label}>
      <SkeletonBlock className="h-40 w-full" />
    </Skeleton>
  )
}
