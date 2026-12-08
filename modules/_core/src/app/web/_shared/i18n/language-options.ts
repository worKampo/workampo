import { LANGUAGE_NAMES, LANGUAGES } from '@workampo/i18n'

// The options of the language selector wherever it shows: the code, the full name as tooltip and `lang`.
export const LANGUAGE_OPTIONS = LANGUAGES.map((language) => ({
  value: language,
  name: LANGUAGE_NAMES[language],
  label: language.toUpperCase(),
  lang: language,
}))
