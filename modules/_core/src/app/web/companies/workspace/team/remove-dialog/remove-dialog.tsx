import { Button } from '@workampo/ui/actions'
import { Banner } from '@workampo/ui/feedback'
import { Field, Input } from '@workampo/ui/forms'
import { AlertDialog } from '@workampo/ui/overlays'
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import type { Member } from '#app/use-cases/companies/members/person-summary/person-summary.record.hook'
import { useRemoveMember } from '#app/use-cases/companies/members/remove-member/remove-member.hook'
import { firstName } from '../../../../_shared/first-name/first-name'
import { pageTitle } from '../../../../_shared/page-title-focus/page-title-focus'
import { useToast } from '../../../../_shared/toast/toast'

// «¿Quitar a X?», over their record. Nothing undoes it, so the word is typed first. Without connection, or refused, it
// stays open to try again.
export function RemoveDialog({
  slug,
  company,
  member,
  onClose,
  onDone,
  onGone,
}: {
  slug: string
  company: string
  member: Member
  onClose: () => void
  onDone: () => void
  // Removed by someone else meanwhile, or given an access the reader does not see.
  onGone: () => void
}) {
  const { t } = useTranslation('team')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const toast = useToast()
  const { mutateAsync, isPending, isReaderOut } = useRemoveMember({ slug, userId: member.userId })
  const [typed, setTyped] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const form = useId()
  // After the dialog's own focus, which goes to its first button.
  useEffect(() => input.current?.focus(), [])

  const name = firstName(member)
  const word = t('removal.word')
  // The keyboard of a phone leaves a space after a word.
  const isConfirmed = typed.trim() === word

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!isConfirmed || isPending) return
    try {
      await mutateAsync()
    } catch (error) {
      const status = error instanceof ApiError ? error.status : undefined
      // The reader was removed too: the page says it, and nothing is known of the other person.
      if (status === 404) return isReaderOut() ? onClose() : onGone()
      const text = status === 0 ? t('removal.offline') : te(errorKeyOf(error))

      return toast({ tone: 'error', text })
    }
    onDone()
  }
  // While the request is out the dialog stays: what comes after belongs to its answer.
  const close = () => {
    if (!isPending) onClose()
  }

  return (
    <AlertDialog
      open
      title={t('removal.title', { name: member.name || member.email })}
      description={t('removal.text', { name, company })}
      onCancel={close}
      returnFocus={pageTitle}
      notice={
        member.pendingInvitations > 0 && (
          <Banner variant="warning">
            {t('removal.invitations', { name, count: member.pendingInvitations })}
          </Banner>
        )
      }
      actions={
        <>
          <Button variant="secondary" onClick={close}>
            {t('removal.cancel')}
          </Button>
          <Button
            type="submit"
            form={form}
            variant="danger"
            disabled={!isConfirmed}
            aria-busy={isPending || undefined}
          >
            {t('removal.confirm')}
          </Button>
        </>
      }
    >
      <form id={form} noValidate onSubmit={(event) => void submit(event)}>
        <Field label={t('removal.type_word', { word })}>
          {(control) => (
            <Input
              {...control}
              ref={input}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
            />
          )}
        </Field>
      </form>
    </AlertDialog>
  )
}
