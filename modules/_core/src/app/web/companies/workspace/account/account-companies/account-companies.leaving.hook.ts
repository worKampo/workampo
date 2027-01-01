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
import { useToast } from '../../../../_shared/toast/toast'
import type { Message } from '../../../../_shared/toast/toast.hook'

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
  // The companies confirmed: if the answer is lost one may be out of them, even with the question closed or about another.
  const [tried, setTried] = useState<Company[]>([])
  const untry = useCallback(
    (slug: string) => setTried((before) => before.filter((company) => company.slug !== slug)),
    [],
  )
  const isEnding = useRef(false)
  useLeavingOpenCompany(tried.find(({ slug }) => slug === open)?.slug)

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
  useEffect(() => {
    // While the request is out, what comes after belongs to its answer.
    if (!companies || isPending) return
    const isOut = (company: Company) => !companies.some(({ slug }) => slug === company.slug)
    const lost = tried.find(isOut)
    if (lost && lost.slug === open) {
      void endOpen(lost)
      return
    }
    const left = lost ?? (asked && isOut(asked) ? asked : undefined)
    if (!left) return
    setNotice({ tone: 'success', text: t('leaving.done', { company: left.name }) })
    setAsked((now) => (now?.slug === left.slug ? null : now))
    if (!lost) return
    untry(lost.slug)
    void forget(lost.slug)
  }, [companies, asked, tried, open, isPending, endOpen, untry, forget, t])

  async function confirm() {
    if (!asked || isPending) return
    setTried((before) => [...before.filter(({ slug }) => slug !== asked.slug), asked])
    try {
      await mutateAsync(asked.slug)
    } catch (error) {
      const status = error instanceof ApiError ? error.status : undefined
      const text = status === 0 ? t('leaving.offline') : te(errorKeyOf(error))
      // Refused, so one is still in: only an answer that was lost leaves the doubt.
      if (status === 403 || status === 409) untry(asked.slug)
      // One owns it now, which its row says: there is nothing to try again.
      if (status !== 403) return toast({ tone: 'error', text })
      setNotice({ tone: 'error', text })

      return setAsked(null)
    }
    if (asked.slug === open) return endOpen(asked)
    untry(asked.slug)
    await forget(asked.slug)
  }
  // While the request is out the question stays: what comes after belongs to its answer.
  const cancel = () => {
    if (!isPending) setAsked(null)
  }

  return { asked, ask: setAsked, confirm, cancel, isPending }
}
