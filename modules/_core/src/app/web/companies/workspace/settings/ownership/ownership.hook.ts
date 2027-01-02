import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { isForbidden } from '#app/use-cases/companies/_shared/forbidden'
import type { OwnerCandidate } from '#app/use-cases/companies/settings/list-owner-candidates/list-owner-candidates.hook'
import {
  isReceiverRefused,
  useTransferOwnership,
} from '#app/use-cases/companies/settings/transfer-ownership/transfer-ownership.hook'
import { useToast } from '../../../../_shared/toast/toast'

export const nameOf = ({ name, email }: { name: string | null; email: string }) => name || email

// Who is chosen, and giving them the company. `refused`: whom it could not be given to; the list, read again, says
// why if they are still in it.
// Without connection, or with any other failure, all stays as it was to try again.
export function usePassing({
  slug,
  people,
  onPassed,
  onNotOwner,
}: {
  slug: string
  people: OwnerCandidate[] | undefined
  onPassed: (to: string) => void
  onNotOwner: () => void
}) {
  const { t } = useTranslation('settings')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const toast = useToast()
  const { mutateAsync, isPending } = useTransferOwnership(slug)
  const [userId, setUserId] = useState<string>()
  const [refused, setRefused] = useState<string>()
  // From the list as it is now: whoever left it, or can no longer receive it, is not chosen.
  const chosen = people?.find((person) => person.userId === userId && !person.isFull)

  const choose = (next: string) => {
    if (isPending) return
    setRefused(undefined)
    setUserId(next)
  }
  async function submit() {
    if (!chosen || isPending) return
    setRefused(undefined)
    try {
      await mutateAsync(chosen.userId)
    } catch (error) {
      if (isForbidden(error)) return onNotOwner()
      if (isReceiverRefused(error)) {
        setUserId(undefined)
        return setRefused(nameOf(chosen))
      }
      const isOffline = error instanceof ApiError && error.status === 0
      const text = isOffline ? t('transfer.offline') : te(errorKeyOf(error))

      return toast({ tone: 'error', text })
    }
    onPassed(nameOf(chosen))
  }

  return { chosen, refused, busy: isPending, choose, submit }
}
