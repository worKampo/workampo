import { LANGUAGE_NAMES, LANGUAGES, type Language } from '@workampo/i18n'
import { isLanguage } from '@workampo/i18n/resolve-language'
import { Select } from '@workampo/ui/forms'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { loadLanguage } from '../../_shared/i18n/i18n'
import { writeLanguageCookie } from '../../_shared/i18n/language-cookie'

// Without a session the choice lives in the cookie; the account takes it after sign-in.
export function useLanguageSelect() {
  const { i18n } = useTranslation()
  const [pending, setPending] = useState<Language>()
  const [failed, setFailed] = useState(false)
  const latest = useRef(0)

  // Of several quick changes only the last switches: an earlier load that ends later is dropped.
  const choose = async (language: Language) => {
    const change = ++latest.current
    setPending(language)
    try {
      await loadLanguage(language)
      if (change !== latest.current) return
      await i18n.changeLanguage(language)
      writeLanguageCookie(language)
      setFailed(false)
    } catch {
      if (change !== latest.current) return
      setFailed(true)
    }
    setPending(undefined)
  }

  return { failed, select: { value: pending ?? i18n.language, busy: !!pending, choose } }
}

export function LanguageSelect({
  value,
  busy,
  choose,
}: ReturnType<typeof useLanguageSelect>['select']) {
  const { t } = useTranslation('common')

  return (
    <Select
      aria-label={t('language.label')}
      aria-busy={busy || undefined}
      value={value}
      onChange={(event) => {
        if (isLanguage(event.target.value)) choose(event.target.value)
      }}
    >
      {LANGUAGES.map((language) => (
        <option key={language} value={language} lang={language}>
          {LANGUAGE_NAMES[language]}
        </option>
      ))}
    </Select>
  )
}
