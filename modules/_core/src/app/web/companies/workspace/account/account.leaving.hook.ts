import { useNavigate, useParams } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import {
  useForgetCompany,
  useLeaveCompany,
} from '#app/use-cases/companies/members/leave-company/leave-company.hook'
import { useToast } from '../../../_shared/toast/toast'
import type { Message } from '../../../_shared/toast/toast.hook'

type Company = { slug: string; name: string }

// «Salir»: which company is being asked about, and what comes after confirming.
export function useLeaving(companies: Company[] | undefined) {
  const { t } = useTranslation('account')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const { slug: open } = useParams({ strict: false })
  const navigate = useNavigate()
  const toast = useToast()
  const forget = useForgetCompany()
  const { mutateAsync, isPending } = useLeaveCompany()
  const [asked, setAsked] = useState<Company | null>(null)
  const [notice, setNotice] = useState<Message | null>(null)

  // Once the question is gone: a toast raised inside a modal that closes at once is lost with it.
  useEffect(() => {
    if (!notice || asked) return
    toast(notice)
    setNotice(null)
  }, [notice, asked, toast])
  // One is out when the company leaves the list. The row goes before the question, so the focus does not go back to a
  // button about to leave.
  const isOut =
    asked !== null && companies !== undefined && !companies.some(({ slug }) => slug === asked.slug)
  useEffect(() => {
    if (!isOut || !asked) return
    setNotice({ tone: 'success', text: t('leaving.done', { company: asked.name }) })
    setAsked(null)
  }, [isOut, asked, t])

  async function confirm() {
    if (!asked || isPending) return
    try {
      await mutateAsync(asked.slug)
    } catch (error) {
      const status = error instanceof ApiError ? error.status : undefined
      const text = status === 0 ? t('leaving.offline') : te(errorKeyOf(error))
      // One owns it now, which its row says: there is nothing to try again.
      if (status !== 403) return toast({ tone: 'error', text })
      setNotice({ tone: 'error', text })

      return setAsked(null)
    }
    if (asked.slug !== open) return forget(asked.slug)
    // It is the company of the menu: first out of its pages, then what is kept of it.
    setAsked(null)
    await navigate({ to: '/account' })
    await forget(asked.slug)
    toast({ tone: 'success', text: t('leaving.done', { company: asked.name }) })
  }
  // While the request is out the question stays: what comes after belongs to its answer.
  const cancel = () => {
    if (!isPending) setAsked(null)
  }

  return { asked, ask: setAsked, confirm, cancel, isPending }
}
