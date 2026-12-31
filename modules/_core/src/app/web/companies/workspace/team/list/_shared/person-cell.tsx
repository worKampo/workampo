import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import { NameLink } from '../../../../../_shared/layout/_shared/name-link'
import { Row } from '../../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../../_shared/layout/_shared/stack'
import { HighlightedText } from '../../../../../_shared/layout/highlight/highlight.text'
import { PersonAvatar } from '../../../_shared/person-avatar'
import { DeadlineBadge } from '../../_shared/deadline-badge/deadline-badge'

// Who a row is: the avatar opens their card and the name their record. Without a name, the email takes its place. Of an
// invitation, who sent it and how long its link has left.
export function PersonCell({
  row: { id, type, name, email, invitation },
  query,
  href,
  onOpen,
}: {
  row: MemberRow
  query: string
  href: string
  onOpen: () => void
}) {
  const { t } = useTranslation('team')

  return (
    <Row gap="md" align={invitation ? 'start' : 'center'}>
      <PersonAvatar
        person={{
          userId: id,
          name: name || email,
          state: type === 'invitation' ? 'invited' : 'member',
        }}
      />
      <Stack gap={invitation ? 'xs' : 'none'}>
        <NameLink href={href} onOpen={onOpen} weight="medium">
          <bdi>
            <HighlightedText text={name || email} query={query} />
          </bdi>
        </NameLink>
        {name && (
          <Text as="div" size="xs" tone="muted">
            <HighlightedText text={email} query={query} />
          </Text>
        )}
        {invitation?.invitedBy && (
          <Text as="div" size="xs" tone="muted">
            <bdi>{t('list.invited_by', { name: invitation.invitedBy.name })}</bdi>
          </Text>
        )}
        {invitation?.expiresAt && (
          <Row>
            <DeadlineBadge expiresAt={invitation.expiresAt} />
          </Row>
        )}
      </Stack>
    </Row>
  )
}
