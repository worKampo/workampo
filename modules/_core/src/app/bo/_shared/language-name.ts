import { LANGUAGE_NAMES } from '@workampo/i18n'

// A language by its own name («Català»); one the product no longer has, by its code.
export const languageName = (language: string): string =>
  LANGUAGE_NAMES[language as keyof typeof LANGUAGE_NAMES] ?? language
