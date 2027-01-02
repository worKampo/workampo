import { RiskyAction, RiskyActions } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { Member } from '#app/use-cases/companies/members/person-summary/person-summary.record.hook'
import { firstName } from '../../../../_shared/first-name/first-name'

// The end of «Ficha», for whoever manages the person: the button that asks before removing them or, when some of their
// accesses are not the reader's to manage, what can be done instead.
export function RecordRemoval({ member, onAsk }: { member: Member; onAsk: () => void }) {
  const { t } = useTranslation('team')
  if (member.hasAccessOutside)
    return (
      <Text size="sm" tone="muted">
        {t('removal.outside')}
      </Text>
    )

  return (
    <RiskyActions label={t('invitation.risky')}>
      <RiskyAction onClick={onAsk}>{t('removal.ask', { name: firstName(member) })}</RiskyAction>
    </RiskyActions>
  )
}
