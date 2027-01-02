import { Field, TagsInput } from '@workampo/ui/forms'
import { Trans, useTranslation } from 'react-i18next'
import { errorKey } from '#app/use-cases/_shared/error-key/error-key'
import type { InvitationExcess } from '#app/use-cases/companies/invitations/read-invitation-limit/read-invitation-limit.excess'
import { normalizeEmail } from '#domain/access/sign-in/email/email'
import { Lines } from '../../../../_shared/layout/_shared/lines'
import { isAddress } from './invite-drawer.addresses'
import type { useInviteForm } from './invite-drawer.use-invite-form'

// «Direcciones de email»: under it, what stops the form first (a limit passed), then why some were refused, then how many
// will be left out. A limit is said only once it is passed, with the numbers the server gives.
export function InviteEmails({
  form: { tags, setTags, setWriting, excess, refused, skipped },
}: {
  form: ReturnType<typeof useInviteForm>
}) {
  const { t } = useTranslation('team')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const isRefused = (tag: string) => refused.some(([email]) => email === normalizeEmail(tag))
  const blocked = Boolean(excess) || refused.length > 0
  const error =
    (excess && <Excess excess={excess} />) ||
    (refused.length > 0 && (
      <Lines>
        {refused.map(([email, code]) => (
          <span key={email}>
            <Trans
              t={t}
              i18nKey="invite.refused"
              values={{ email, reason: te(errorKey(code)) }}
              components={{ email: <bdi /> }}
            />
          </span>
        ))}
      </Lines>
    )) ||
    (skipped > 0 && t('invite.skipped', { count: skipped }))

  return (
    <Field label={t('invite.emails')} help={t('invite.emails_help')} error={error}>
      {(control) => (
        <TagsInput
          {...control}
          // Leaving some out stops nothing: the field is wrong only while the invitations cannot be created as they are.
          {...(!blocked && { 'aria-invalid': undefined })}
          values={tags}
          onChange={setTags}
          onWriting={setWriting}
          isValid={(tag) => isAddress(tag) && !isRefused(tag)}
          placeholder={t('invite.emails_placeholder')}
          labels={{
            remove: (email) => t('invite.remove_email', { email }),
            invalid: t('invite.invalid_email'),
            count: (count) => t('invite.emails_count', { count }),
          }}
        />
      )}
    </Field>
  )
}

function Excess({ excess }: { excess: InvitationExcess }) {
  const { t } = useTranslation('team')
  const over = t('invite.over', { count: excess.over })
  if (excess.kind === 'people')
    return excess.left === 0
      ? t('invite.no_room', { over })
      : t('invite.room', { count: excess.left, over })
  const people = t('invite.people', { count: excess.max })
  if (excess.kind === 'request') return t('invite.limit_request', { people, over })
  const { unit, count } = excess.period

  return t('invite.limit_company', {
    people,
    over,
    period: t(`invite.${unit}`, { count }),
    left: t('invite.left', { count: excess.left }),
  })
}
