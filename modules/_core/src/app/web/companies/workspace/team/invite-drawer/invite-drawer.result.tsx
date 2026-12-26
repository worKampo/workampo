import { Button } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { Handoff } from '@workampo/ui/feedback'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useMe } from '#app/use-cases/access/me.hook'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { invitationDeadline } from '#domain/companies/invitations/invitation-expiry/invitation-expiry'
import { useCopy } from '../../../../_shared/copy/copy.hook'
import { downloadCsv } from '../../../../_shared/csv/csv'
import { Row } from '../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import { mediumDate } from '../../../../_shared/short-date/short-date'
import { WorkspaceIcons } from '../../_shared/workspace-icons'
import type { CreatedInvitation } from './invite-drawer.types'

// The invitations just created, whose links the reader passes on: the file with all of them and, for only one, the message
// ready to send.
export function InviteResult({
  slug,
  invitations,
}: {
  slug: string
  invitations: CreatedInvitation[]
}) {
  const { t, i18n } = useTranslation(['team', 'companies'])
  const count = invitations.length
  const [only] = invitations
  const title = useRef<HTMLDivElement>(null)
  // The form that held the focus is gone.
  useEffect(() => title.current?.focus(), [])
  const roleOf = ({ accesses }: CreatedInvitation) =>
    accesses.map(({ roleKey }) => t(`companies:shell.roles.${roleKey}`, { defaultValue: roleKey }))
  const unitOf = ({ accesses }: CreatedInvitation) =>
    accesses.map(({ unit }) => (unit.isRoot ? t('list.whole_company') : (unit.name ?? '')))
  const download = () =>
    downloadCsv(t('invited.file'), [
      [
        t('invited.columns.email'),
        t('invited.columns.role'),
        t('invited.columns.unit'),
        t('invited.columns.link'),
        t('invited.columns.expires'),
      ],
      ...invitations.map((invitation) => [
        invitation.email,
        roleOf(invitation).join(', '),
        unitOf(invitation).join(', '),
        invitation.link ?? '',
        mediumDate(new Date(invitation.expiresAt), i18n.language),
      ]),
    ])

  return (
    <Stack gap="lg">
      <Stack gap="xs" ref={title} tabIndex={-1}>
        <Text weight="medium">{t('invited.created', { count })}</Text>
        <Text>{t('invited.hint', { count })}</Text>
      </Stack>
      <Row>
        <Button variant={count === 1 ? 'secondary' : 'primary'} size="small" onClick={download}>
          {WorkspaceIcons.download}
          {t('invited.download')}
        </Button>
      </Row>
      {count === 1 && only?.link && <Message slug={slug} invitation={only} link={only.link} />}
    </Stack>
  )
}

function Message({
  slug,
  invitation: { email, expiresAt, accesses },
  link,
}: {
  slug: string
  invitation: CreatedInvitation
  link: string
}) {
  const { t } = useTranslation(['team', 'companies'])
  const { copyText } = useCopy()
  const me = useMe().data
  const company = useCompanyContext(slug).data?.name ?? ''
  const [access] = accesses
  if (!access) return null
  const { roleKey, unit } = access

  return (
    <Handoff
      to={email}
      subject={t('invited.message_subject', { company })}
      body={t('invited.message_body', {
        count: invitationDeadline(expiresAt, new Date()).days,
        person: me?.name || me?.email || '',
        company,
        role: t(`companies:shell.roles.${roleKey}`, { defaultValue: roleKey }),
        place: unit.isRoot ? t('invited.in_company') : t('invited.in_unit', { unit: unit.name }),
        link,
      })}
      link={link}
      labels={{
        title: t('invited.handoff'),
        open: t('invited.open_email'),
        to: { name: t('invited.to'), copy: t('invited.copy_to') },
        subject: { name: t('invited.subject'), copy: t('invited.copy_subject') },
        body: { name: t('invited.body'), copy: t('invited.copy_body') },
      }}
      onCopy={(part, text) => void copyText(text, t(`invited.copied_${part}`))}
    />
  )
}
