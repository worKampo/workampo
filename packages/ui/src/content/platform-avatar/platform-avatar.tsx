// docs/design/components.md, "Avatars": what worKampo itself did has no person, so its mark, in no one's colour. The
// size and shape of a person's `Avatar`, and decorative like it.
export function PlatformAvatar() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-muted font-semibold text-avatar text-text-2 select-none"
    >
      wK
    </span>
  )
}
