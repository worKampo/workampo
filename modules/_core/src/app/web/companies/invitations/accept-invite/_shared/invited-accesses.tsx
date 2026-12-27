import { Avatar, CardList, Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { OpenedLink } from '#app/use-cases/companies/invitations/open-link/open-link.hook'
import { CardRow } from '../../../../_shared/layout/_shared/card-row'
import { Row } from '../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import { RecordName } from '../../../../_shared/record/_shared/record-name'

type Accesses = Extract<OpenedLink, { state: 'open' }>['accesses']

// What the invitation gives: a row for each access, the way to its unit and the role under it. A long way wraps.
export function InvitedAccesses({ company, accesses }: { company: string; accesses: Accesses }) {
  const { t } = useTranslation(['invite', 'companies'])

  return (
    <CardList>
      {accesses.map(({ roleKey, unitNames }) => {
        const above = unitNames.slice(0, -1)
        const unit = unitNames.at(-1)

        return (
          <CardRow key={`${roleKey} ${unitNames.join(' › ')}`}>
            <Row gap="md">
              <Avatar kind="company" name={unit ?? company} />
              <Stack>
                <Text tone="muted">
                  {above.length > 0 && <bdi>{above.join(' › ')} › </bdi>}
                  <RecordName>
                    <strong>{unit ?? t('open.whole_company')}</strong>
                  </RecordName>
                </Text>
                <Text size="xs" tone="muted">
                  {t(`companies:shell.roles.${roleKey}`, { defaultValue: roleKey })}
                </Text>
              </Stack>
            </Row>
          </CardRow>
        )
      })}
    </CardList>
  )
}
