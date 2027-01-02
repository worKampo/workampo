import { LANGUAGE_NAMES } from '@workampo/i18n'
import { useTranslation } from 'react-i18next'
import type { CompanyRecord } from '#app/use-cases/companies/backoffice/company-record/company-record.hook'
import { Hint } from '../../../../../web/_shared/layout/_shared/hint'
import { Facts } from '../../../../../web/_shared/record/_shared/facts'
import { RecordName } from '../../../../../web/_shared/record/_shared/record-name'
import { mediumDate, timeAgo } from '../../../../../web/_shared/short-date/short-date'
import { StateBadge } from '../_shared/state-badge'

const languageName = (language: string): string =>
  LANGUAGE_NAMES[language as keyof typeof LANGUAGE_NAMES] ?? language

// «Ficha»: how the company is, since when and in which language.
export function RecordFacts({
  company: { state, createdAt, language },
}: {
  company: CompanyRecord
}) {
  const { t, i18n } = useTranslation('backoffice')
  const created = new Date(createdAt)

  return (
    <Facts
      columns={3}
      items={[
        { term: t('companies.list.state'), details: <StateBadge state={state} /> },
        {
          term: t('companies.list.created'),
          details: (
            <Hint content={timeAgo(created, { language: i18n.language, now: new Date() })}>
              <RecordName>
                <time dateTime={created.toISOString()}>{mediumDate(created, i18n.language)}</time>
              </RecordName>
            </Hint>
          ),
        },
        {
          term: t('companies.record.language'),
          details: (
            <RecordName>
              {language ? languageName(language) : t('companies.record.no_language')}
            </RecordName>
          ),
        },
      ]}
    />
  )
}
