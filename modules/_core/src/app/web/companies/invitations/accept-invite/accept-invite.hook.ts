import { useNavigate, useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import {
  type AcceptedInvitation,
  useAcceptInvitation,
} from '#app/use-cases/companies/invitations/accept-invitation/accept-invitation.hook'
import { inAppPath } from '../../../_shared/router/in-app-path/in-app-path'
import { useToast } from '../../../_shared/toast/toast'

// Accepts and enters the company, with the notice of what the person got.
export function useAcceptInvite(token: string) {
  const { t } = useTranslation(['invite', 'companies'])
  const navigate = useNavigate()
  const router = useRouter()
  const toast = useToast()
  const accept = useAcceptInvitation()

  const enter = (accepted: AcceptedInvitation) => {
    toast({ tone: 'success', text: joinedText(accepted) })
    const path = inAppPath(accepted.url)
    if (path) void navigate({ href: path })
    else router.options.context.browser.location.assign(accepted.url)
  }

  const run = () =>
    accept.mutate(token, {
      onSuccess: enter,
      onError: (error) => {
        // The link changed while the page was open, or the session ended: the page says which.
        if (isRefusal(error)) void router.invalidate()
      },
    })

  return {
    accept: run,
    // Until the company opens: a second press has nothing to do.
    isBusy: accept.isPending || accept.isSuccess,
    messageKey: accept.error ? errorKeyOf(accept.error) : undefined,
  }

  function joinedText({ companyName: company, accesses }: AcceptedInvitation) {
    const [access, ...more] = accesses
    if (!access || more.length > 0) return t('joined.company', { company })
    const role = t(`companies:shell.roles.${access.roleKey}`, { defaultValue: access.roleKey })
    const unit = access.unitNames.at(-1)

    return unit
      ? t('joined.role_unit', { company, role, unit })
      : t('joined.role', { company, role })
  }
}

// Too many tries is not about the link: it waits, with its message.
const isRefusal = (error: unknown) =>
  error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 429
