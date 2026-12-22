import { cx } from '../../../_shared/cx'
import { ContentIcons } from '../../content-icons'

// docs/design/components.md, "Avatars": the shape comes from the kind.
export const RADIUS = {
  person: { md: 'rounded-full', lg: 'rounded-full' },
  company: { md: 'rounded-lg', lg: 'rounded-xl' },
}

// The camera on its veil, at once on hover, focus or an image dragged over; and, on a touch screen with no
// hover, the small badge at the bottom end corner.
export function AvatarCamera({ radius, dragging }: { radius: string; dragging: boolean }) {
  return (
    <>
      <span
        aria-hidden="true"
        className={cx(
          'absolute inset-0 grid place-items-center bg-text/55 text-bg group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:hidden',
          radius,
          dragging ? 'opacity-100' : 'opacity-0',
        )}
      >
        {ContentIcons.camera}
      </span>
      <span
        aria-hidden="true"
        className="absolute -end-1 -bottom-1 hidden size-5 place-items-center rounded-full border border-border bg-surface text-text-1 pointer-coarse:grid"
      >
        {ContentIcons.camera}
      </span>
    </>
  )
}
