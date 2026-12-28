import { useRouteDrawer } from '../../../_shared/drawer/route-drawer/route-drawer'
import { CancelDialog } from './cancel-dialog/cancel-dialog'
import { InvitationRecord } from './invitation-record/invitation-record'
import { InviteDrawer } from './invite-drawer/invite-drawer'
import type { useTeamInvitations } from './team.invitations.hook'

// What opens over Equipo about invitations: the form, the record of one and the question before cancelling it.
export function TeamInvitationDrawers({
  slug,
  invitations: { open, startChange, lost, renewal, created, cancelling, ask, keep, done, gone },
}: {
  slug: string
  invitations: ReturnType<typeof useTeamInvitations>
}) {
  const panel = useRouteDrawer('panel')
  const record = useRouteDrawer('invitation')
  const member = useRouteDrawer('member')

  return (
    <>
      {record.value !== undefined && member.value === undefined && (
        <InvitationRecord
          key={record.value}
          slug={slug}
          altKey={record.value}
          row={open}
          isRenewing={renewal.isRenewing}
          startChange={startChange}
          onRenew={(invited) => void renewal.one(invited)}
          onCancel={ask}
          onLost={lost}
        />
      )}
      {panel.value === 'invite' && <InviteDrawer slug={slug} onCreated={created} />}
      {cancelling && (
        <CancelDialog slug={slug} invited={cancelling} onClose={keep} onDone={done} onGone={gone} />
      )}
    </>
  )
}
