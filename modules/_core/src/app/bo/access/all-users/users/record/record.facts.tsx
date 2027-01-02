import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { UserRecord } from '#app/use-cases/access/backoffice/user-record/user-record.hook'
import { Hint } from '../../../../../web/_shared/layout/_shared/hint'
import { Stack } from '../../../../../web/_shared/layout/_shared/stack'
import { Facts } from '../../../../../web/_shared/record/_shared/facts'
import { RecordName } from '../../../../../web/_shared/record/_shared/record-name'
import { mediumDate, timeAgo } from '../../../../../web/_shared/short-date/short-date'
import { languageName } from '../../../../_shared/language-name'

// Since when the account exists and in which language, and that only its person changes what is theirs.
export function RecordFacts({ user: { createdAt, language } }: { user: UserRecord }) {
  const { t, i18n } = useTranslation('backoffice')
  const created = new Date(createdAt)

  return (
    <Stack gap="md">
      <Facts
        items={[
          {
            term: t('users.record.registered'),
            details: (
              <Hint content={timeAgo(created, { language: i18n.language, now: new Date() })}>
                <RecordName>
                  <time dateTime={created.toISOString()}>{mediumDate(created, i18n.language)}</time>
                </RecordName>
              </Hint>
            ),
          },
          {
            term: t('users.record.language'),
            details: (
              <RecordName>
                {language ? languageName(language) : t('users.record.no_language')}
              </RecordName>
            ),
          },
        ]}
      />
      <Text size="xs" tone="muted">
        {t('users.record.own_help')}
      </Text>
    </Stack>
  )
}
