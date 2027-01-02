import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Invitation } from '#app/use-cases/companies/invitations/read-invitation/read-invitation.hook'
import { useRenewInvitations } from '#app/use-cases/companies/invitations/renew-invitation/renew-invitation.hook'
import type { RenewalRefusal } from '#app/use-cases/companies/invitations/renew-invitation/renew-invitation.many'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import { focusTitleIfLost } from '../../../../_shared/page-title-focus/page-title-focus'
import { useToast } from '../../../../_shared/toast/toast'

// `altKey`: the code its record's address carries, for who may open it.
export type Invited = { id: string; email: string; altKey: string | null }

// The new link is copied by itself, so it can be passed on at once. A browser that does not let it is no failure: the
// link is renewed and its record has it.
async function copied(link: string | null) {
  if (link === null) return false
  try {
    await navigator.clipboard.writeText(link)
    return true
  } catch {
    return false
  }
}

// «Renovar enlace», of one invitation (its row, its record) or of the chosen rows, and what is said afterwards.
export function useRenewal({
  slug,
  items,
  onRenewed,
  onGone,
}: {
  slug: string
  items: MemberRow[]
  onRenewed: (renewed: Invitation[]) => void
  // Accepted or cancelled meanwhile: there is nothing to renew.
  onGone: (invited: Invited) => void
}) {
  const { t } = useTranslation(['team', 'companies'])
  const toast = useToast()
  const { mutateAsync, isPending, variables } = useRenewInvitations(slug)
  const [warning, setWarning] = useState<string | null>(null)
  const fail = (text: string) => toast({ tone: 'error', text })

  async function one(invited: Invited) {
    const { id, email } = invited
    if (isPending) return
    const { renewed, refused, offline } = await mutateAsync([id])
    const [invitation] = renewed
    if (invitation) {
      onRenewed(renewed)
      const isCopied = await copied(invitation.link)
      const text = isCopied
        ? t('invitation.renewed_copied', { email })
        : t('renewal.done', { count: 1 })
      return toast({ tone: 'success', text })
    }
    if (offline) return fail(t('renewal.offline'))
    const why = refused[0]?.why
    if (why === 'gone') onGone(invited)
    fail(refusalText(why))
  }

  // Only the invitations of the chosen rows. What it returns stays chosen: the ones refused.
  async function many(ids: string[]): Promise<string[]> {
    const invited = items.flatMap(({ id, email, type, invitation }) =>
      type === 'invitation' && invitation && ids.includes(id)
        ? [{ id, email, altKey: invitation.altKey }]
        : [],
    )
    setWarning(null)
    if (invited.length === 0) {
      fail(t('renewal.none'))
      return ids
    }
    const { renewed, refused, offline } = await mutateAsync(invited.map(({ id }) => id))
    for (const { id, why } of refused) {
      const gone = why === 'gone' && invited.find((one) => one.id === id)
      if (gone) onGone(gone)
    }
    const stay = refused.filter(({ why }) => why !== 'gone').map(({ id }) => id)
    if (renewed.length === 0) {
      const reasons = new Set(refused.map(({ why }) => why))
      const [why] = reasons.size === 1 ? reasons : []
      fail(offline ? t('renewal.offline') : refusalText(why))
      return stay
    }
    onRenewed(renewed)
    if (refused.length === 0)
      toast({ tone: 'success', text: t('renewal.done', { count: renewed.length }) })
    else {
      const about = (['recent', 'full', 'gone', 'failed'] as const).flatMap((why) => {
        const [first, ...others] = refused.filter((refusal) => refusal.why === why)
        const email = invited.find(({ id }) => id === first?.id)?.email

        return first ? [t(`renewal.${why}`, { count: others.length + 1, email })] : []
      })
      setWarning(
        [
          t('renewal.partial', { count: renewed.length, total: invited.length }),
          ...about,
          ...(stay.length > 0 ? [t('renewal.selected', { count: stay.length })] : []),
        ].join(' '),
      )
    }

    return stay
  }

  function refusalText(why: RenewalRefusal | undefined) {
    if (why === 'recent') return t('companies:errors.invitation_renewed_recently')
    if (why === 'full') return t('companies:errors.people_limit')

    return why === 'gone' ? t('invitation.gone') : t('renewal.failed')
  }

  return {
    one,
    many,
    isRenewing: (id: string) => isPending && variables.includes(id),
    warning,
    // Its button goes with it.
    closeWarning() {
      setWarning(null)
      focusTitleIfLost()
    },
  }
}
