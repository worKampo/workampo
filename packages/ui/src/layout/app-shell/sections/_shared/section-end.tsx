import { cx } from '../../../../_shared/cx'
import { AppShellIcons } from '../../app-shell-icons'
import { NavCount, type NavCountValue } from '../../items/_shared/nav-count'

// The end of a section's button: the arrow and, before it while the section is closed, what waits inside.
export function SectionEnd({
  expanded,
  count,
}: {
  expanded: boolean
  count: NavCountValue | undefined
}) {
  const shown = expanded ? undefined : count

  return (
    <>
      {shown && <NavCount count={shown} />}
      <span
        className={cx(
          'flex shrink-0 motion-safe:transition-transform motion-safe:duration-(--motion-section)',
          !shown && 'ms-auto',
          expanded && 'rotate-180',
        )}
      >
        {AppShellIcons.chevron}
      </span>
    </>
  )
}
