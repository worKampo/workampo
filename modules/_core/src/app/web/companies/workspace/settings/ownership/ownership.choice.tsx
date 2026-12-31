import { Avatar } from '@workampo/ui/content'
import { Banner } from '@workampo/ui/feedback'
import { ChoiceCards } from '@workampo/ui/forms'
import { useTranslation } from 'react-i18next'
import type { OwnerCandidate } from '#app/use-cases/companies/settings/list-owner-candidates/list-owner-candidates.hook'
import { nameOf } from './ownership.hook'

// The people to choose from, and what whoever chooses becomes.
export function OwnershipChoice({
  people,
  chosen,
  company,
  onChoose,
}: {
  people: OwnerCandidate[]
  chosen: OwnerCandidate | undefined
  company: string
  onChoose: (userId: string) => void
}) {
  const { t } = useTranslation('settings')

  return (
    <>
      <ChoiceCards
        label={t('transfer.label')}
        options={people.map((person) => ({
          value: person.userId,
          label: nameOf(person),
          description: person.name
            ? t('transfer.with_email', { email: person.email })
            : t('transfer.admin'),
          leading: <Avatar kind="person" name={nameOf(person)} />,
        }))}
        value={chosen?.userId ?? ''}
        onValueChange={onChoose}
      />
      <Banner variant="info" role="note">
        {t('transfer.notice', { company })}
      </Banner>
    </>
  )
}
