import { Button, CopyButton } from '@workampo/ui/actions'
import { CardList, Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { Invitation } from '#app/use-cases/companies/invitations/read-invitation/read-invitation.hook'
import { isInvitationExpired } from '#domain/companies/invitations/invitation-expiry/invitation-expiry'
import { useCopy } from '../../../../_shared/copy/copy.hook'
import { CardRow } from '../../../../_shared/layout/_shared/card-row'
import { Hint } from '../../../../_shared/layout/_shared/hint'
import { Row } from '../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import { RecordSection } from '../../../../_shared/record/_shared/record-section'
import { mediumDate, timeAgo } from '../../../../_shared/short-date/short-date'
import { DeadlineBadge } from '../_shared/deadline-badge/deadline-badge'
import { Inviter } from '../_shared/inviter'

// «Invitación»: who sent it, when, and how long its link has left. An expired link is not copied: it only gets a new one.
export function InvitationCard({
  slug,
  invitation: { invitedBy, createdAt, expiresAt, link },
  isRenewing,
  onRenew,
}: {
  slug: string
  invitation: Invitation
  isRenewing: boolean
  onRenew: () => void
}) {
  const { t, i18n } = useTranslation('team')
  const { copyText } = useCopy()
  const now = new Date()
  const sent = new Date(createdAt)
  const live = link !== null && !isInvitationExpired(expiresAt, now) ? link : null

  return (
    <RecordSection title={t('invitation.title')}>
      <CardList>
        <CardRow>
          <Stack gap="sm">
            <Text as="div">
              <Row wrap>
                {invitedBy && (
                  <>
                    {t('invitation.invited_by')}
                    <Row>
                      <Inviter slug={slug} inviter={invitedBy} />
                      <span aria-hidden="true">·</span>
                    </Row>
                  </>
                )}
                <Hint content={mediumDate(sent, i18n.language)}>
                  <time dateTime={createdAt}>
                    {timeAgo(sent, { language: i18n.language, now, inside: invitedBy !== null })}
                  </time>
                </Hint>
              </Row>
            </Text>
            <Row>
              <DeadlineBadge expiresAt={expiresAt} />
            </Row>
          </Stack>
          <Row gap="xs" fixed>
            {live !== null && (
              <CopyButton
                label={t('invitation.copy_link')}
                onCopy={() => void copyText(live, t('invitation.link_copied'))}
              />
            )}
            <Button
              variant="secondary"
              size="small"
              aria-busy={isRenewing || undefined}
              onClick={onRenew}
            >
              {t('invitation.renew')}
            </Button>
          </Row>
        </CardRow>
      </CardList>
    </RecordSection>
  )
}
