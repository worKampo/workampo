import { LANGUAGE_NAMES, LANGUAGES, type Language } from '@workampo/i18n'
import { isLanguage } from '@workampo/i18n/resolve-language'
import { Segmented } from '@workampo/ui/forms'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { loadLanguage } from '../../_shared/i18n/i18n'
import { writeLanguageCookie } from '../../_shared/i18n/language-cookie'
import { useToast } from '../../_shared/toast/toast'

// Without a session the choice lives in the cookie; the account takes it after sign-in.
export function useLanguageSelect() {
  const { t, i18n } = useTranslation('companies')
  const toast = useToast()
  const [pending, setPending] = useState<Language>()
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
    } catch {
      if (change !== latest.current) return
      toast({
        tone: 'error',
        text: t('shell.account.language_failed'),
        action: { label: t('shell.account.retry'), onAction: () => void choose(language) },
      })
    }
    setPending(undefined)
  }

  return { value: i18n.resolvedLanguage ?? i18n.language, busy: pending, choose }
}

export function LanguageSelect({ value, busy, choose }: ReturnType<typeof useLanguageSelect>) {
  const { t } = useTranslation('common')

  return (
    <Segmented
      label={t('language.label')}
      value={value}
      {...(busy ? { busy } : {})}
      onValueChange={(next) => {
        if (isLanguage(next)) choose(next)
      }}
      options={LANGUAGES.map((language) => ({
        value: language,
        name: LANGUAGE_NAMES[language],
        label: language.toUpperCase(),
        lang: language,
      }))}
    />
  )
}
