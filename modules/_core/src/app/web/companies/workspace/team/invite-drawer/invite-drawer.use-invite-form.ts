import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError, type ApiErrorCode } from '#app/use-cases/_shared/api-error/api-error'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { useCreateInvitations } from '#app/use-cases/companies/invitations/create-invitations/create-invitations.hook'
import { invitationExcess } from '#app/use-cases/companies/invitations/read-invitation-limit/read-invitation-limit.excess'
import { useInvitationLimit } from '#app/use-cases/companies/invitations/read-invitation-limit/read-invitation-limit.hook'
import type { InvitationRole } from '#domain/companies/invitations/invitation-access/invitation-access'
import { useToast } from '../../../../_shared/toast/toast'
import { addressesOf, refusedIn } from './invite-drawer.addresses'
import type { CreatedInvitation } from './invite-drawer.types'

const FIRST_ROLE: InvitationRole = 'member'
// Whether it was done all the same: nothing readable came back.
const isUnanswered = (error: unknown) =>
  !(error instanceof ApiError) || error.status === 0 || error.status >= 500
const NOBODY: ReadonlyMap<string, ApiErrorCode> = new Map()

// The form to invite people: one role in one place for all of them, and all are invited or none. One Idempotency-Key per
// attempt: a retry of the same people sends the same key, so a lost answer never invites twice.
export function useInviteForm({
  slug,
  firstPlace,
  onCreated,
}: {
  slug: string
  firstPlace: string
  onCreated: (invitations: CreatedInvitation[]) => void
}) {
  const { t } = useTranslation('team')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const toast = useToast()
  const create = useCreateInvitations(slug)
  const limit = useInvitationLimit(slug)
  const [tags, setTags] = useState<string[]>([])
  const [writing, setWriting] = useState('')
  const [roleKey, setRoleKey] = useState<InvitationRole>(FIRST_ROLE)
  const [unitId, setUnitId] = useState(firstPlace)
  const [refused, setRefused] = useState(NOBODY)
  const [unanswered, setUnanswered] = useState<string | null>(null)
  const attempt = useRef<{ signature: string; key: string } | null>(null)
  const { emails, skipped } = addressesOf(tags, writing)
  const items = emails.map((email) => ({ email, roleKey, unitId }))
  const signature = JSON.stringify(items)
  // The same people again after a lost answer are not new ones: if they were invited, the API gives them back.
  const excess = signature === unanswered ? null : invitationExcess(emails.length, limit.data)

  async function fail(error: unknown, sent: string[]) {
    if (error instanceof ApiError) {
      if (error.status === 0) return toast({ tone: 'error', text: t('invite.offline') })
      const found = refusedIn(error, sent)
      if (found.size > 0) return setRefused(found)
      // Others of the company invited meanwhile: the form says how many are left, as when it is passed by writing.
      if (
        error.code === 'companies.too_many_invitations' ||
        error.code === 'companies.people_limit'
      ) {
        const { data } = await limit.refetch()
        if (invitationExcess(sent.length, data)) return
      }
    }
    toast({ tone: 'error', text: te(errorKeyOf(error)) })
  }

  // Its end is awaited by the form, which then takes the focus to the field if it was refused.
  async function submit() {
    if (create.isPending || emails.length === 0 || excess) return
    if (attempt.current?.signature !== signature)
      attempt.current = { signature, key: crypto.randomUUID() }
    setRefused(NOBODY)
    await create.mutateAsync({ items, idempotencyKey: attempt.current.key }).then(
      (created) => onCreated(created.items),
      (error: unknown) => {
        setUnanswered(isUnanswered(error) ? signature : null)
        return fail(error, emails)
      },
    )
  }

  return {
    tags,
    setTags,
    setWriting,
    roleKey,
    setRoleKey,
    unitId,
    setUnitId,
    count: emails.length,
    skipped,
    excess,
    limit,
    people: limit.data?.people,
    // Only of those still there.
    refused: [...refused].filter(([email]) => emails.includes(email)),
    submit,
    isPending: create.isPending,
    isDirty:
      tags.length > 0 || writing.trim() !== '' || roleKey !== FIRST_ROLE || unitId !== firstPlace,
  }
}
