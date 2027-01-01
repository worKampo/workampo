import { Button } from '@workampo/ui/actions'
import { Avatar, Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import { CardRow } from '../../../../_shared/layout/_shared/card-row'
import { Row } from '../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import { RecordButton } from '../../../../_shared/record/_shared/record-button'
import { RecordLink } from '../../../../_shared/record/_shared/record-link'
import { inAppPath } from '../../../../_shared/router/in-app-path/in-app-path'

type Company = { name: string; slug: string; url: string; role: string | null }

// One of my companies: the row opens it, and at its end the way out. The owner's is to give it to someone else, in its Configuración.
export function AccountCompany({ company, onLeave }: { company: Company; onLeave: () => void }) {
  const { t } = useTranslation(['account', 'companies'])
  const { name, slug, url, role } = company
  const isOwner = role === 'owner'
  // A company on another origin (its subdomain) is a full navigation.
  const isHere = inAppPath(url) !== undefined
  const home = isHere ? `/c/${slug}` : url.replace(/\/$/, '')

  return (
    <CardRow linked top>
      <Row gap="md" align="start">
        <Avatar kind="company" name={name} />
        <Stack>
          <Text as="div" weight="medium">
            <RecordLink to={home as never} whole>
              <bdi>{name}</bdi>
            </RecordLink>
          </Text>
          <Text size="xs" tone="muted">
            {/* Whoever only has accesses below the company has no role in it. */}
            {role ? t(`companies:shell.roles.${role}`, { defaultValue: role }) : `/c/${slug}`}
          </Text>
          {isOwner && (
            <Text size="xs" tone="muted">
              {t('leaving.owner')}
            </Text>
          )}
        </Stack>
      </Row>
      <Row fixed>
        {isOwner ? (
          <RecordButton
            // The router drops `search` from an address of another origin: there it goes written.
            to={`${home}/settings${isHere ? '' : '?transfer=1'}` as never}
            search={{ transfer: 1 } as never}
            aria-label={t('leaving.transfer_of', { company: name })}
          >
            {t('leaving.transfer')}
          </RecordButton>
        ) : (
          <Button
            variant="secondary"
            size="small"
            aria-label={t('leaving.ask_of', { company: name })}
            onClick={onLeave}
          >
            {t('leaving.ask')}
          </Button>
        )}
      </Row>
    </CardRow>
  )
}
