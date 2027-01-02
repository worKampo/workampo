import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { UserRecord } from '#app/use-cases/access/backoffice/user-record/user-record.hook'
import { Badge } from '../../../../../web/_shared/layout/_shared/badge'
import { Stack } from '../../../../../web/_shared/layout/_shared/stack'
import { RecordSection } from '../../../../../web/_shared/record/record-section/record-section'
import { RecordEntries } from './record.entries'

const TONES = { entered: 'positive', failed: 'negative', expired: 'warn', pending: 'info' } as const

// How an account enters, to help who cannot: its last attempts, each with how it ended, and the sessions it has open.
export function RecordAccess({ user: { attempts, sessions } }: { user: UserRecord }) {
  const { t } = useTranslation('backoffice')
  // What is not known is not named.
  const device = ({ browser, os }: { browser: string | null; os: string | null }) =>
    browser && os ? t('users.record.browser_on_os', { browser, os }) : (browser ?? os)

  return (
    <Stack gap="lg">
      <RecordSection title={t('users.record.attempts')}>
        <RecordEntries
          empty={t('users.record.no_attempts')}
          entries={attempts.map((attempt) => ({
            id: attempt.id,
            name: t(`users.record.methods.${attempt.method}`),
            details: [device(attempt), attempt.city],
            at: attempt.createdAt,
            end: (
              <Badge dot tone={TONES[attempt.result]}>
                {t(`users.record.results.${attempt.result}`)}
              </Badge>
            ),
          }))}
        />
        <Text size="xs" tone="muted">
          {t('users.record.attempts_help')}
        </Text>
      </RecordSection>
      <RecordSection title={t('users.record.sessions')}>
        <RecordEntries
          empty={t('users.record.no_sessions')}
          entries={sessions.map((session) => ({
            id: session.id,
            name: device(session) ?? t('users.record.session'),
            details: [session.city],
            at: session.createdAt,
          }))}
        />
      </RecordSection>
    </Stack>
  )
}
