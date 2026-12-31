import { useNavigate, useParams } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import {
  useForgetCompany,
  useLeaveCompany,
  useLeavingOpenCompany,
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
  // The company of the menu, once confirmed: if the answer is lost one may be out of it, even with the question closed.
  const [tried, setTried] = useState<Company | null>(null)
  const isEnding = useRef(false)
  useLeavingOpenCompany(tried?.slug)

  // Once the question is gone: a toast raised inside a modal that closes at once is lost with it.
  useEffect(() => {
    if (!notice || asked) return
    toast(notice)
    setNotice(null)
  }, [notice, asked, toast])
  // Out of the company of the menu: first out of its pages, then what is kept of it.
  const endOpen = useCallback(
    async ({ slug, name }: Company) => {
      // The answer and the list may both say it.
      if (isEnding.current) return
      isEnding.current = true
      setAsked(null)
      await navigate({ to: '/account' })
      await forget(slug)
      toast({ tone: 'success', text: t('leaving.done', { company: name }) })
    },
    [navigate, forget, toast, t],
  )
  // One is out when the company leaves the list. The row goes before the question, so the focus does not go back to a
  // button about to leave.
  const leaving = asked ?? tried
  const isOut =
    leaving !== null &&
    companies !== undefined &&
    !companies.some(({ slug }) => slug === leaving.slug)
  useEffect(() => {
    // While the request is out, what comes after belongs to its answer.
    if (!isOut || !leaving || isPending) return
    if (leaving.slug === tried?.slug) {
      void endOpen(leaving)
      return
    }
    setNotice({ tone: 'success', text: t('leaving.done', { company: leaving.name }) })
    setAsked(null)
  }, [isOut, leaving, tried, isPending, endOpen, t])

  async function confirm() {
    if (!asked || isPending) return
    if (asked.slug === open) setTried(asked)
    try {
      await mutateAsync(asked.slug)
    } catch (error) {
      const status = error instanceof ApiError ? error.status : undefined
      const text = status === 0 ? t('leaving.offline') : te(errorKeyOf(error))
      // One owns it now, which its row says: there is nothing to try again.
      if (status !== 403) return toast({ tone: 'error', text })
      setNotice({ tone: 'error', text })
      setTried(null)

      return setAsked(null)
    }
    if (asked.slug !== open) return forget(asked.slug)
    await endOpen(asked)
  }
  // While the request is out the question stays: what comes after belongs to its answer.
  const cancel = () => {
    if (!isPending) setAsked(null)
  }

  return { asked, ask: setAsked, confirm, cancel, isPending }
}
