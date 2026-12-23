import type { ReactNode } from 'react'
import { CopyButton } from '../../actions/copy-button/copy-button'
import { Avatar } from '../../content/avatar/avatar'
import { OverlaysIcons } from '../overlays-icons'

// What a person's card says. Everything but the name is there only when it is known: the email, for whoever may see it.
export function PersonSummary({
  name,
  avatarName,
  src,
  roles,
  status,
  lastSeen,
  email,
  footer,
}: {
  name: string
  // What the avatar takes its initials from; the name by default. Undefined for who has none.
  avatarName?: string | undefined
  src?: string | undefined
  // «Administrador · Sede Norte».
  roles?: string | undefined
  // A badge.
  status?: ReactNode
  // «Última vez hace 2 h».
  lastSeen?: string | undefined
  email?: { address: string; copyLabel: string; onCopy: () => void } | undefined
  // Where else to go: «Ver en Equipo».
  footer?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Avatar kind="person" name={avatarName ?? name} src={src} />
        <div className="flex min-w-0 flex-col">
          <bdi className="font-semibold wrap-anywhere text-text">{name}</bdi>
          {roles && <span className="text-xs wrap-anywhere text-text-2">{roles}</span>}
        </div>
      </div>
      {(status || lastSeen) && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-text-2">
          {status}
          {lastSeen}
        </div>
      )}
      {email && (
        <div className="flex items-center gap-2 text-text-2">
          {OverlaysIcons.mail}
          <span className="min-w-0 grow truncate text-text-1" title={email.address}>
            {email.address}
          </span>
          <CopyButton label={email.copyLabel} onCopy={email.onCopy} className="-my-1.5 shrink-0" />
        </div>
      )}
      {footer && <div className="flex border-t border-border pt-3">{footer}</div>}
    </div>
  )
}
