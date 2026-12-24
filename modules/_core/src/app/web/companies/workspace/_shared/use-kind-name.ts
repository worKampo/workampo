import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { kindName } from '#domain/companies/units/unit-kind/unit-kind'

// The name of a unit's type in the person's language; one of the company's own comes back as it was written.
export function useKindName() {
  const { i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? i18n.language

  return useCallback((kind: string) => kindName(kind, language), [language])
}
