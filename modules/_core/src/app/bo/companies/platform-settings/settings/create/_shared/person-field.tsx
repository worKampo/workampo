import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAllUsers } from '#app/use-cases/access/backoffice/list-all-users/list-all-users.hook'
import { allUsersList } from '#domain/access/all-users-list'
import { useSettledValue } from '../../../../../../web/_shared/settled-value.hook'
import { type Picked, PickField } from './pick-field'
import { searchFor } from './search-for'

// Which person the exception is for, by their name or their email. `companyId`: only those in that company, which goes
// first (null while it is not chosen); undefined is anybody.
export function PersonField({
  companyId,
  picked,
  onPick,
}: {
  companyId: string | null | undefined
  picked: Picked | null
  onPick: (person: Picked | null) => void
}) {
  const { t } = useTranslation('backoffice')
  const [text, setText] = useState('')
  const q = useSettledValue(text)
  const people = useAllUsers(
    searchFor(allUsersList, {
      q: picked ? picked.name : q,
      ...(companyId && { filters: { company: [companyId] } }),
    }),
  )
  const waits = companyId === null

  return (
    <PickField
      label={t('platform_settings.create.person')}
      placeholder={t(`platform_settings.create.${waits ? 'company_first' : 'pick_person'}`)}
      disabled={waits}
      found={(people.data?.items ?? []).map(({ id, name, email }) => ({
        id,
        name: name || email,
        label: name ? `${name} · ${email}` : email,
      }))}
      picked={picked}
      onSearch={setText}
      onPick={onPick}
    />
  )
}
