import { useNavigate, useSearch } from '@tanstack/react-router'
import { RiskyAction, RiskyActions } from '@workampo/ui/actions'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '../../../../_shared/toast/toast'
import type { Message } from '../../../../_shared/toast/toast.hook'
import { OwnershipDialog } from './ownership.dialog'

type Company = { name: string; role: string | null }

// The end of Configuración, for the owner: the button that gives the company to someone else. It goes, with its dialog, as
// soon as whoever looks is no longer the owner.
export function Ownership({ slug, company }: { slug: string; company: Company }) {
  const { t } = useTranslation('settings')
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [notice, setNotice] = useState<Message | null>(null)
  // «Transferir la propiedad» of Mi cuenta comes with the dialog asked in the address (#768). It is asked once: Back and a
  // reload find the page without it.
  const navigate = useNavigate()
  const search: Record<string, unknown> = useSearch({ strict: false })
  const isAsked = search.transfer !== undefined
  useEffect(() => {
    if (!isAsked) return
    setOpen(true)
    void navigate({ to: '.', replace: true, search: {} as never })
  }, [isAsked, navigate])
  const isOwner = company.role === 'owner'
  const isAsking = open && isOwner
  // Once the dialog is gone: a toast raised inside a modal that closes at once is lost with it.
  useEffect(() => {
    if (!notice || isAsking) return
    toast(notice)
    setNotice(null)
    setOpen(false)
  }, [notice, isAsking, toast])
  // The page learned it by itself with the dialog open: nothing else would say why it goes.
  const isTaken = open && !isOwner && !notice
  useEffect(() => {
    if (!isTaken) return
    setNotice({ tone: 'error', text: t('transfer.not_owner', { company: company.name }) })
  }, [isTaken, company.name, t])
  if (!isOwner) return null

  return (
    <>
      <RiskyActions label={t('transfer.risky')}>
        <RiskyAction tone="neutral" onClick={() => setOpen(true)}>
          {t('transfer.ask')}
        </RiskyAction>
      </RiskyActions>
      {open && (
        <OwnershipDialog
          slug={slug}
          company={company.name}
          onClose={() => setOpen(false)}
          // Not closed here: it goes with the button once the page knows the role changed. Closed before, the focus would
          // go back to a button about to leave.
          onPassed={(name) => setNotice({ tone: 'success', text: t('transfer.done', { name }) })}
          onNotOwner={() => {
            setNotice({ tone: 'error', text: t('transfer.not_owner', { company: company.name }) })
            setOpen(false)
          }}
        />
      )}
    </>
  )
}
