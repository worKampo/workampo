import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAllCompanies } from '#app/use-cases/companies/backoffice/list-all-companies/list-all-companies.hook'
import { allCompaniesList } from '#domain/companies/all-companies-list'
import { useSettledValue } from '../../../../../../web/_shared/settled-value.hook'
import { type Picked, PickField } from './pick-field'
import { searchFor } from './search-for'

// Which company the exception is for, by its name or its address.
export function CompanyField({
  picked,
  onPick,
}: {
  picked: Picked | null
  onPick: (company: Picked | null) => void
}) {
  const { t } = useTranslation('backoffice')
  const [text, setText] = useState('')
  const q = useSettledValue(text)
  const companies = useAllCompanies(searchFor(allCompaniesList, { q: picked ? picked.name : q }))

  return (
    <PickField
      label={t('platform_settings.create.company')}
      placeholder={t('platform_settings.create.pick_company')}
      found={(companies.data?.items ?? []).map(({ id, name, slug }) => ({
        id,
        name,
        label: `${name} · /c/${slug}`,
      }))}
      picked={picked}
      onSearch={setText}
      onPick={onPick}
    />
  )
}
